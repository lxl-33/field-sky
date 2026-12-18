import { lexer } from './vendor/marked/marked.js';
// Only construct local formatting elements. Model output never becomes HTML,
// a navigation target, a remote image request or a WebView bridge call.
function append(parent, tokens) {
    function add(tag, target = parent) {
        const node = document.createElement(tag);
        target.append(node);
        return node;
    }
    for (const t of tokens) {
        switch (t.type) {
            case 'space':
            case 'def': break;
            case 'br':
            case 'hr':
                add(t.type);
                break;
            case 'heading':
                append(add('h' + t.depth), t.tokens);
                break;
            case 'paragraph':
                append(add('p'), t.tokens);
                break;
            case 'strong':
            case 'em':
            case 'del':
            case 'blockquote':
                append(add(t.type), t.tokens);
                break;
            case 'codespan':
                add('code').textContent = t.text;
                break;
            case 'code':
                add('pre').textContent = t.text;
                break;
            case 'list': {
                const list = add(t.ordered ? 'ol' : 'ul');
                if (t.ordered)
                    list.setAttribute('start', String(t.start));
                for (const item of t.items)
                    append(add('li', list), item.tokens);
                break;
            }
            case 'table': {
                const table = add('table');
                function row(cells) {
                    const tr = add('tr', table);
                    for (const cell of cells)
                        append(add(cell.header ? 'th' : 'td', tr), cell.tokens);
                }
                row(t.header);
                t.rows.forEach(row);
                break;
            }
            case 'checkbox':
                parent.append(t.checked ? '☑ ' : '☐ ');
                break;
            case 'link':
            case 'text':
                if (t.tokens)
                    append(parent, t.tokens);
                else
                    parent.append(t.text);
                break;
            case 'image':
            case 'escape':
                parent.append(t.text);
                break;
            default: parent.append(t.raw);
        }
    }
}
export function renderReply(target, text) {
    const formatted = document.createElement('div');
    try {
        append(formatted, lexer(text));
        target.replaceChildren(...Array.from(formatted.childNodes));
    }
    catch {
        target.textContent = text;
    }
}
