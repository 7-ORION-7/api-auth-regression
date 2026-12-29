import { randomBytes } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import { assertLabUrl } from './target.ts';

export interface Reply {
  status: number;
  body: string;
}
export interface User {
  name: string;
  token: string;
}
export interface Book {
  title: string;
  secret: string;
}

/** Lowercase letters and digits only: secure mode rejects emails with hyphens or capitals. */
const unique = (label: string) => `${label}${randomBytes(5).toString('hex')}`;
const redactTokens = (text: string) => text.replaceAll(/eyJ[\w-]+\.[\w-]+\.[\w-]*/g, '<jwt>');

export class Vampi {
  readonly #request: APIRequestContext;
  readonly #origin: string;
  readonly #exchanges: string[] = [];

  constructor(request: APIRequestContext, baseURL: string | undefined) {
    this.#request = request;
    this.#origin = assertLabUrl(baseURL ?? '');
  }

  /** Every request goes through here, so none can leave the lab. */
  async send(method: string, path: string, options: { as?: User; data?: object } = {}): Promise<Reply> {
    const url = new URL(path, this.#origin);
    if (url.origin !== this.#origin) throw new Error(`Refusing to leave the lab: ${path}`);

    const response = await this.#request.fetch(url.href, {
      method,
      maxRedirects: 0,
      ...(options.data && { data: options.data }),
      ...(options.as && { headers: { Authorization: `Bearer ${options.as.token}` } }),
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

  /** Registers a new user and logs in. The user owns no books. */
  async newUser(label: string): Promise<User> {
    const name = unique(label);
    const password = unique('pw');
    await this.#prepare('POST', '/users/v1/register', {
      data: { username: name, password, email: `${name}@example.com` },
    });
    const login = await this.#prepare('POST', '/users/v1/login', { data: { username: name, password } });
    return { name, token: String(login.auth_token) };
  }

  async addBook(owner: User): Promise<Book> {
    const book = { title: unique('book'), secret: unique('secret') };
    await this.#prepare('POST', '/books/v1', {
      as: owner,
      data: { book_title: book.title, secret: book.secret },
    });
    return book;
  }

  readBook(reader: User, book: Book): Promise<Reply> {
    return this.send('GET', `/books/v1/${book.title}`, { as: reader });
  }

  whoAmI(user: User): Promise<Reply> {
    return this.send('GET', '/me', { as: user });
  }

  /** For steps that must work before an attack. VAmPI answers 200 to a failed login, so the status is not enough. */
  async #prepare(method: string, path: string, options: { as?: User; data: object }): Promise<Record<string, unknown>> {
    const reply = await this.send(method, path, options);
    const body = reply.status === 200 ? (JSON.parse(reply.body) as Record<string, unknown>) : {};
    if (body.status !== 'success') {
      throw new Error(`Preparation failed: ${method} ${path} answered ${reply.status} ${reply.body.slice(0, 200)}`);
    }
    return body;
  }
}
