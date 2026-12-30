import { createServer, IncomingMessage, Server, ServerResponse } from 'http';
import { AddressInfo, createServer as createTcpServer, Socket } from 'net';

export interface SentEmail {
  to: string[];
  raw: string;
}

interface StoredObject {
  body: Buffer;
  contentType: string;
}

export interface FakeServices {
  /** Use as SUPABASE_URL. Also serves the stub print page and `/__test/emails`. */
  url: string;
  smtpPort: number;
  stop: () => Promise<void>;
}

const STORAGE = '/storage/v1/object/';
const PUBLIC = `${STORAGE}public/`;
export const PRINT_STUB_PATH = '/print-stub';

const readBody = async (req: IncomingMessage): Promise<Buffer> => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
};

const sendJson = (res: ServerResponse, status: number, body: unknown): void => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

const listen = (server: Server | ReturnType<typeof createTcpServer>) =>
  new Promise<number>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () =>
      resolve((server.address() as AddressInfo).port),
    );
  });

/** The part of the Supabase Storage HTTP API that supabase-js calls from StorageService. */
const createStorageServer = (emails: SentEmail[]): Server => {
  const objects = new Map<string, StoredObject>();

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const { pathname } = new URL(req.url ?? '/', 'http://fake');
    const path = decodeURIComponent(pathname);
    res.setHeader('access-control-allow-origin', '*');

    if (path === '/__test/emails') return sendJson(res, 200, emails);

    if (path.startsWith(PRINT_STUB_PATH)) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end('<main data-report-ready="true">รายงานทดสอบ</main>');
    }

    if (path.startsWith(PUBLIC) && ['GET', 'HEAD'].includes(req.method ?? '')) {
      const object = objects.get(path.slice(PUBLIC.length));
      if (!object) return sendJson(res, 404, { message: 'not found' });
      res.writeHead(200, { 'content-type': object.contentType });
      return res.end(req.method === 'HEAD' ? undefined : object.body);
    }

    if (path.startsWith(`${STORAGE}list/`)) {
      const bucket = path.slice(`${STORAGE}list/`.length);
      const { prefix } = JSON.parse((await readBody(req)).toString()) as {
        prefix: string;
      };
      const root = `${bucket}/${prefix ? `${prefix}/` : ''}`;
      return sendJson(
        res,
        200,
        [...objects.keys()]
          .filter((key) => key.startsWith(root))
          .map((key) => ({ name: key.slice(root.length) })),
      );
    }

    if (path.startsWith(STORAGE)) {
      const key = path.slice(STORAGE.length);
      if (req.method === 'POST' || req.method === 'PUT') {
        objects.set(key, {
          body: await readBody(req),
          contentType: req.headers['content-type'] ?? '',
        });
        return sendJson(res, 200, { Id: key, Key: key });
      }
      if (req.method === 'DELETE') {
        const { prefixes } = JSON.parse((await readBody(req)).toString()) as {
          prefixes: string[];
        };
        prefixes.forEach((prefix) => objects.delete(`${key}/${prefix}`));
        return sendJson(res, 200, []);
      }
      const object = objects.get(key);
      if (!object) return sendJson(res, 404, { message: 'not found' });
      res.writeHead(200, { 'content-type': object.contentType });
      return res.end(object.body);
    }

    return sendJson(res, 404, { message: `no fake for ${req.method} ${path}` });
  };

  return createServer((req, res) => {
    handle(req, res).catch((error: unknown) =>
      sendJson(res, 500, { message: String(error) }),
    );
  });
};

/** Accepts every message and keeps it in memory. Nothing leaves this process. */
const createSmtpServer = (emails: SentEmail[], sockets: Set<Socket>) =>
  createTcpServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => socket.destroy());

    let buffer = '';
    let to: string[] = [];
    let inData = false;
    const reply = (line: string) => socket.write(`${line}\r\n`);

    const onCommand = (line: string) => {
      const verb = line.slice(0, 4).toUpperCase();
      if (verb === 'EHLO') return reply('250-fake\r\n250 AUTH PLAIN');
      if (verb === 'AUTH') return reply('235 ok');
      if (verb === 'RCPT') to.push(/<(.+?)>/.exec(line)?.[1] ?? line);
      if (verb === 'QUIT') {
        reply('221 bye');
        return socket.end();
      }
      if (verb === 'DATA') {
        inData = true;
        return reply('354 go');
      }
      return reply('250 ok');
    };

    socket.on('data', (chunk) => {
      buffer += chunk.toString('latin1');
      for (;;) {
        const terminator = inData ? '\r\n.\r\n' : '\r\n';
        const end = buffer.indexOf(terminator);
        if (end === -1) return;
        const content = buffer.slice(0, end);
        buffer = buffer.slice(end + terminator.length);
        if (inData) {
          emails.push({ to, raw: content });
          to = [];
          inData = false;
          reply('250 queued');
        } else {
          onCommand(content);
        }
      }
    });
    reply('220 fake');
  });

export const startFakeServices = async (): Promise<FakeServices> => {
  const emails: SentEmail[] = [];
  const sockets = new Set<Socket>();
  const storage = createStorageServer(emails);
  const smtp = createSmtpServer(emails, sockets);
  const [storagePort, smtpPort] = await Promise.all([
    listen(storage),
    listen(smtp),
  ]);

  return {
    url: `http://127.0.0.1:${storagePort}`,
    smtpPort,
    stop: async () => {
      sockets.forEach((socket) => socket.destroy());
      storage.closeAllConnections();
      await Promise.all(
        [storage, smtp].map(
          (server) => new Promise((resolve) => server.close(resolve)),
        ),
      );
    },
  };
};
