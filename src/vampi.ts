import { randomBytes } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import { assertLabUrl } from './target.ts';

export interface Reply {
  status: number;
  body: string;
}
/**
 * Whoever sends a request. The name only labels the report; the token is what VAmPI sees.
 * With an empty token the request has no Authorization header.
 */
export interface Session {
  name: string;
  token: string;
}
export interface User extends Session {
  email: string;
  password: string;
}
interface RequestOptions {
  as?: Session;
  data?: object;
}
export interface Book {
  title: string;
  secret: string;
}

/** Lowercase letters and digits only: secure mode rejects emails with hyphens or capitals. */
export const unique = (label: string) => `${label}${randomBytes(5).toString('hex')}`;
const redactTokens = (text: string) => text.replaceAll(/eyJ[\w-]+\.[\w-]+\.[\w-]*/g, '<jwt>');

export class Vampi {
  readonly #request: APIRequestContext;
  readonly #origin: string;
  readonly #exchanges: string[] = [];

  constructor(request: APIRequestContext, baseURL: string | undefined) {
    this.#request = request;
    this.#origin = assertLabUrl(baseURL ?? '');
  }

  /**
   * Every request goes through here, so none can leave the lab. A server error stops the
   * test: it is neither a successful attack nor a denial, so it cannot prove anything.
   */
  async send(method: string, path: string, options: RequestOptions = {}): Promise<Reply> {
    const reply = await this.sendRaw(method, path, options);
    if (reply.status >= 500) throw new Error(`Server error: ${method} ${path} answered ${reply.status}`);
    return reply;
  }

  /** Like `send`, but returns server errors too. */
  async sendRaw(method: string, path: string, options: RequestOptions = {}): Promise<Reply> {
    const url = new URL(path, this.#origin);
    if (url.origin !== this.#origin) throw new Error(`Refusing to leave the lab: ${path}`);

    const response = await this.#request.fetch(url.href, {
      method,
      maxRedirects: 0,
      ...(options.data && { data: options.data }),
      ...(options.as?.token ? { headers: { Authorization: `Bearer ${options.as.token}` } } : {}),
    });
    const reply = { status: response.status(), body: await response.text() };
    this.#exchanges.push(
      redactTokens(
        [
          `# ${options.as?.name ?? 'anonymous'}`,
          `${method} ${url.pathname} ${options.data ? JSON.stringify(options.data) : ''}`.trim(),
          `${reply.status} ${reply.body.trim()}`,
        ].join('\n'),
      ),
    );
    return reply;
  }

  /** Requests and replies in order, without tokens, to attach to the report. */
  get transcript(): string {
    return this.#exchanges.join('\n\n');
  }

  /** Registers a new user and logs in. The user owns no books, so deleting them is safe. */
  async newUser(label: string, extraFields: object = {}): Promise<User> {
    const name = unique(label);
    const password = unique('pw');
    const email = `${name}@example.com`;
    await this.#prepare('POST', '/users/v1/register', { data: { username: name, password, email, ...extraFields } });
    return { name, email, password, token: await this.#tokenFor(name, password) };
  }

  /** The administrator that VAmPI creates, with its published password. */
  async seedAdmin(): Promise<Session> {
    return { name: 'admin', token: await this.#tokenFor('admin', 'pass1') };
  }

  async addBook(owner: Session): Promise<Book> {
    const book = { title: unique('book'), secret: unique('secret') };
    await this.#prepare('POST', '/books/v1', {
      as: owner,
      data: { book_title: book.title, secret: book.secret },
    });
    return book;
  }

  readBook(reader: Session, book: Book): Promise<Reply> {
    return this.send('GET', `/books/v1/${book.title}`, { as: reader });
  }

  deleteUser(sender: Session, target: User): Promise<Reply> {
    return this.send('DELETE', `/users/v1/${target.name}`, { as: sender });
  }

  whoAmI(session: Session): Promise<Reply> {
    return this.send('GET', '/me', { as: session });
  }

  async profile(session: Session): Promise<{ username: string; email: string; admin: boolean }> {
    const reply = await this.whoAmI(session);
    if (reply.status !== 200) throw new Error(`GET /me as ${session.name} answered ${reply.status}`);
    return (JSON.parse(reply.body) as { data: { username: string; email: string; admin: boolean } }).data;
  }

  /**
   * VAmPI answers 200 to a failed login, and also when its own login code crashes ("An error
   * occurred!"). A crash says nothing about the user, so it stops the test like a 5xx does.
   */
  async logIn(username: string, password: string): Promise<Reply> {
    const reply = await this.send('POST', '/users/v1/login', { data: { username, password } });
    const { status, message } = JSON.parse(reply.body) as { status?: unknown; message?: unknown };
    const isAnswer = status === 'success' || (status === 'fail' && message !== 'An error occurred!');
    if (!isAnswer || reply.status === 400) throw new Error(`Unclear login answer: ${reply.status} ${reply.body}`);
    return reply;
  }

  async canLogIn({ name, password }: User): Promise<boolean> {
    const reply = await this.logIn(name, password);
    return 'auth_token' in (JSON.parse(reply.body) as object);
  }

  async #tokenFor(username: string, password: string): Promise<string> {
    const { auth_token: token } = await this.#prepare('POST', '/users/v1/login', { data: { username, password } });
    if (typeof token !== 'string') throw new Error(`Preparation failed: no token for ${username}`);
    return token;
  }

  /** For steps that must work before an attack. */
  async #prepare(method: string, path: string, options: RequestOptions): Promise<Record<string, unknown>> {
    const reply = await this.send(method, path, options);
    const body = reply.status === 200 ? (JSON.parse(reply.body) as Record<string, unknown>) : {};
    if (body.status !== 'success') {
      throw new Error(`Preparation failed: ${method} ${path} answered ${reply.status} ${reply.body.slice(0, 200)}`);
    }
    return body;
  }
}
