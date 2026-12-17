/**
 * A small DOM stub for the host views in the node test runner (test strategy seam S5).
 *
 * The host views are plain TypeScript classes that render into one element. This stub records
 * `innerHTML`, `textContent`, queried child nodes, and appended children. Assigning `innerHTML`
 * drops the recorded child nodes, as the browser replaces the children.
 */

export class StubClassList {
  private readonly names = new Set<string>();
  add(...names: string[]): void {
    for (const name of names) this.names.add(name);
  }
  remove(...names: string[]): void {
    for (const name of names) this.names.delete(name);
  }
  toggle(name: string, force?: boolean): boolean {
    const on = force ?? !this.names.has(name);
    if (on) this.names.add(name);
    else this.names.delete(name);
    return on;
  }
  contains(name: string): boolean {
    return this.names.has(name);
  }
}

export class StubNode {
  readonly tagName: string;
  readonly classList = new StubClassList();
  readonly dataset: Record<string, string> = {};
  textContent = '';
  hidden = false;
  disabled = false;
  scrollTop = 0;
  className = '';
  private _innerHTML = '';
  private readonly attributes = new Map<string, string>();
  private readonly queried = new Map<string, StubNode>();
  private readonly appended: (StubNode | string)[] = [];

  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
  }

  get innerHTML(): string {
    return this._innerHTML;
  }
  set innerHTML(value: string) {
    this._innerHTML = value;
    this.queried.clear();
    this.appended.length = 0;
  }

  addEventListener(..._args: unknown[]): void {}
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  append(...nodes: (StubNode | string)[]): void {
    this.appended.push(...nodes);
  }
  querySelector(selector: string): StubNode | null {
    let node = this.queried.get(selector);
    if (!node) {
      node = new StubNode();
      this.queried.set(selector, node);
    }
    return node;
  }
  querySelectorAll(): StubNode[] {
    return [];
  }
  closest(): StubNode | null {
    return null;
  }
  scrollIntoView(): void {}
  animate(): void {}
  remove(): void {}

  get queriedChildren(): StubNode[] {
    return [...this.queried.values()];
  }
  get appendedChildren(): (StubNode | string)[] {
    return [...this.appended];
  }
}

/** The markup and recorded child text of a node and its children. */
export function renderedText(node: StubNode | string): string {
  if (typeof node === 'string') return node;
  let out = `${node.innerHTML}${node.textContent}`;
  for (const child of node.queriedChildren) out += renderedText(child);
  for (const child of node.appendedChildren) out += renderedText(child);
  return out;
}

export interface DocumentStub {
  document: Document;
  body: StubNode;
}

/** A minimal `document` for a view that creates and appends one child element. */
export function createDocumentStub(): DocumentStub {
  const body = new StubNode('body');
  const doc = {
    body,
    createElement: (tag: string): StubNode => new StubNode(tag),
  };
  return { document: doc as unknown as Document, body };
}

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

/**
 * The opening tag of the innermost element that directly holds `text` in a markup string.
 * Returns null when the text is absent or is not inside an element.
 */
export function enclosingOpeningTag(html: string, text: string): string | null {
  const at = html.indexOf(text);
  if (at < 0) return null;
  const prefix = html.slice(0, at);
  const stack: { name: string; tag: string }[] = [];
  const tagPattern = /<\/?([a-zA-Z][\w-]*)(?:\s[^<>]*?)?\/?>/g;
  for (const match of prefix.matchAll(tagPattern)) {
    const tag = match[0];
    const name = match[1]!.toLowerCase();
    if (tag.startsWith('</')) {
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        if (stack[i]!.name === name) {
          stack.splice(i, 1);
          break;
        }
      }
    } else if (!tag.endsWith('/>') && !VOID_TAGS.has(name)) {
      stack.push({ name, tag });
    }
  }
  return stack.length > 0 ? stack[stack.length - 1]!.tag : null;
}
