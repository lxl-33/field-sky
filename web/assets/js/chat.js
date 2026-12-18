let sequence = 0;
function request(body) {
    return new Promise(resolve => {
        const id = ++sequence;
        const timer = setTimeout(() => finish({ id, status: 0 }), 115000);
        function finish(reply) {
            clearTimeout(timer);
            window.removeEventListener('skyChatReply', receive);
            resolve(reply);
        }
        function receive(event) {
            const reply = event.detail;
            if (reply.id === id)
                finish(reply);
        }
        window.addEventListener('skyChatReply', receive);
        try {
            window.FieldSky.chatStep(id, JSON.stringify(body));
        }
        catch {
            finish({ id, status: 0 });
        }
    });
}
export function setupChat(msg) {
    const form = document.querySelector('#chat-form');
    const input = document.querySelector('#chat-input');
    const button = form.querySelector('button');
    const log = document.getElementById('chat-log');
    input.placeholder = msg.chatHint;
    input.setAttribute('aria-label', msg.aiChat);
    async function ask(prompt) {
        let body = { prompt };
        for (let i = 0; i <= 10; i++) {
            const { status, step } = await request(body);
            if (status === 0 || status === 401)
                return msg.chatOffline;
            if (status === 503)
                return msg.chatSetup;
            if (status !== 200 || !step)
                return msg.chatFailed;
            if (typeof step.text === 'string')
                return step.text;
            if (document.hidden)
                return msg.chatPaused;
            if (i === 10 || !step.cursor || !window.fieldSkyTool)
                return msg.chatFailed;
            body = { cursor: step.cursor, result: window.fieldSkyTool(step.name, step.args) };
        }
        return msg.chatFailed;
    }
    form.onsubmit = async (event) => {
        event.preventDefault();
        const prompt = input.value.trim();
        if (!prompt || button.disabled)
            return;
        button.disabled = true;
        input.value = '';
        input.blur();
        const question = document.createElement('p'), answer = document.createElement('p');
        question.className = 'question';
        question.textContent = prompt;
        answer.textContent = msg.chatThinking;
        log.append(question, answer);
        while (log.children.length > 41)
            log.children[1].remove();
        log.scrollTop = log.scrollHeight;
        try {
            answer.textContent = await ask(prompt);
        }
        catch {
            answer.textContent = msg.chatFailed;
        }
        finally {
            button.disabled = false;
            log.scrollTop = log.scrollHeight;
        }
    };
}
