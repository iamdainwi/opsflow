import {
  Body,
  BadRequestException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { Upload } from './dto/files.dto.js';
import { createId } from '@paralleldrive/cuid2';
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import {
  and,
  eq,
  files,
  auditLogs,
  InjectDrizzle,
  type MySql2Database,
} from '../database/index.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/auth.types.js';
import { TicketsService } from './tickets.service.js';

const root = process.env.UPLOAD_PATH || 'attachments';
const Bucket = process.env.S3_BUCKET;
const s3 = Bucket
  ? new S3Client({ endpoint: process.env.S3_ENDPOINT, forcePathStyle: true })
  : undefined;
async function remove(Key: string) {
  if (s3) await s3.send(new DeleteObjectCommand({ Bucket, Key }));
  else await rm(join(root, Key), { force: true });
}
@Controller('tickets/:id/files')
export class FilesController {
  constructor(
    private tickets: TicketsService,
    @InjectDrizzle() private db: MySql2Database,
  ) {}
  @Get() async list(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    await this.tickets.findAccessible(actor, id);
    return this.db.select().from(files).where(eq(files.ticketId, id));
  }
  @Post() async upload(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: Upload,
  ) {
    await this.tickets.findAccessible(actor, id);
    const Key = createId();
    const type = input.name.toLowerCase().endsWith('.png')
      ? 'image/png'
      : 'image/jpeg';
    const original = Buffer.from(input.data, 'base64');
    if (original.length > 2097152)
      throw new BadRequestException('File exceeds 2 MiB');
    let body: Buffer;
    try {
      const image = sharp(original, {
        limitInputPixels: 16000000,
        failOn: 'warning',
      });
      const meta = await image.metadata();
      if (type !== 'image/' + meta.format) throw new Error();
      body = await image.rotate().toBuffer();
      if (body.length > 2097152) throw new Error();
    } catch {
      throw new BadRequestException('Use a small PNG or JPEG image');
    }
    if (s3)
      await s3.send(
        new PutObjectCommand({ Bucket, Key, Body: body, ContentType: type }),
      );
    else {
      await mkdir(root, { recursive: true });
      await writeFile(join(root, Key), body, { flag: 'wx', mode: 0o600 });
    }
    try {
      await this.db.transaction(async (tx) => {
        await tx.insert(files).values({
          id: Key,
          ticketId: id,
          userId: actor.id,
          type,
          name: input.name,
        });
        await tx.insert(auditLogs).values({
          ticketId: id,
          actorId: actor.id,
          action: 'ATTACHMENT_ADDED',
          newState: { fileId: Key, name: input.name },
        });
      });
    } catch (e) {
      await remove(Key);
      throw e;
    }
    return { id: Key };
  }
  private async find(actor: AuthUser, id: string, key: string) {
    await this.tickets.findAccessible(actor, id);
    const [file] = await this.db
      .select()
      .from(files)
      .where(and(eq(files.ticketId, id), eq(files.id, key)));
    if (!file) throw new NotFoundException();
    return file;
  }
  @Get(':key') async download(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Param('key') key: string,
  ) {
    const file = await this.find(actor, id, key);
    const bytes = s3
      ? await (
          await s3.send(new GetObjectCommand({ Bucket, Key: file.id }))
        ).Body!.transformToByteArray()
      : await readFile(join(root, file.id));
    return { data: Buffer.from(bytes).toString('base64') };
  }
  @Delete(':key') async delete(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Param('key') key: string,
  ) {
    const file = await this.find(actor, id, key);
    if (actor.id !== file.userId && actor.role !== 'admin')
      throw new ForbiddenException();
    await this.db.transaction(async (tx) => {
      await tx.delete(files).where(eq(files.id, file.id));
      await tx.insert(auditLogs).values({
        ticketId: id,
        actorId: actor.id,
        action: 'ATTACHMENT_REMOVED',
        previousState: { fileId: file.id },
      });
    });
    await remove(file.id);
  }
}
