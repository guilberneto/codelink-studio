import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import * as Y from 'yjs';
const allowedOrigins = (process.env.CORS_ORIGINS ||
    'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
const app = express();
const http = createServer(app);
const io = new Server(http, {
    cors: {
        origin: allowedOrigins,
        methods: ['GET', 'POST'],
    },
    allowRequest: (req, callback) => {
        const origin = req.headers.origin;
        callback(null, !origin || allowedOrigins.includes(origin));
    },
    maxHttpBufferSize: 2e6,
});
const valid = (n) => typeof n === 'string' && /^[\w-][\w. -]{0,100}\.(html|css|js|ts)$/i.test(n);
const rooms = new Map();
const seed = { 'index.html': '<h1>Minha primeira aula</h1><p id="result"></p>', 'style.css': 'body { font-family: system-ui; padding: 24px; }', 'main.ts': 'let contador: number = 0;\nconst nome = "Ana";\ncontador += 1;\nconsole.log(nome, contador);\ndocument.querySelector("#result")!.textContent = String(contador);' };
const storage = process.env.WORKSPACE_PATH ||
    'workspaces.json';
try {
    const saved = JSON.parse(readFileSync(storage, 'utf8'));
    for (const [room, entries] of Object.entries(saved)) {
        const m = new Map();
        for (const [n, u] of Object.entries(entries)) {
            if (valid(n)) {
                const d = new Y.Doc();
                Y.applyUpdate(d, Uint8Array.from(u));
                m.set(n, d);
            }
        }
        rooms.set(room, m);
    }
}
catch (e) {
    if (e.code !== 'ENOENT')
        throw e;
}
function persist() { writeFileSync(storage + '.tmp', JSON.stringify(Object.fromEntries([...rooms].map(([r, m]) => [r, Object.fromEntries([...m].map(([n, d]) => [n, Array.from(Y.encodeStateAsUpdate(d))]))])))); renameSync(storage + '.tmp', storage); }
const calls = new Map();
app.get('/health', (_, res) => res.json({ ok: true }));
io.on('connection', s => {
    let room = '';
    let name = '';
    const peers = () => [...io.sockets.sockets.values()].filter(p => p.data.room === room).map(p => ({ id: p.id, name: p.data.name }));
    const presence = () => io.to(room).emit('presence', peers());
    const files = () => rooms.get(room);
    const snapshot = () => [...files()].map(([name, d]) => ({ name, update: Array.from(Y.encodeStateAsUpdate(d)) }));
    const leaveCall = () => { const c = s.data.call; if (!c)
        return; calls.get(c)?.delete(s.id); s.leave(c); io.to(c).emit('call-left', s.id); delete s.data.call; if (!calls.get(c)?.size)
        calls.delete(c); };
    const joinCall = (c) => { leaveCall(); const set = calls.get(c) || new Set(); s.emit('call-peers', [...set]); set.add(s.id); calls.set(c, set); s.data.call = c; s.join(c); };
    s.on('join', (p, ack) => { if (room || typeof p?.room !== 'string' || !/^[-\w]{1,64}$/.test(p.room) || typeof p.name !== 'string')
        return ack?.({ error: 'Sala inválida' }); room = 'workspace:' + p.room; name = p.name.slice(0, 60); s.data.room = room; s.data.name = name; s.join(room); if (!rooms.has(room)) {
        const m = new Map();
        for (const [n, v] of Object.entries(seed)) {
            const d = new Y.Doc();
            d.getText('code').insert(0, v);
            m.set(n, d);
        }
        rooms.set(room, m);
        persist();
    } ack?.({ files: snapshot() }); presence(); });
    s.on('file', (p, ack) => { if (!room)
        return; try {
        if (!valid(p.name))
            throw Error('Extensão não permitida');
        const m = files();
        if (p.action === 'create') {
            if (m.has(p.name) || m.size >= 100 || typeof p.content !== 'string' || p.content.length > 500000)
                throw Error('Arquivo inválido ou existente');
            const d = new Y.Doc();
            d.getText('code').insert(0, p.content);
            m.set(p.name, d);
        }
        else if (p.action === 'rename') {
            if (!valid(p.next) || m.has(p.next) || !m.has(p.name))
                throw Error('Nome inválido ou existente');
            m.set(p.next, m.get(p.name));
            m.delete(p.name);
        }
        else if (p.action === 'delete') {
            m.delete(p.name);
        }
        else
            throw Error('Operação inválida');
        persist();
        io.to(room).emit('files', snapshot());
        ack?.({ ok: true });
    }
    catch (e) {
        ack?.({ error: String(e) });
    } });
    s.on('edit', p => { if (!room || !valid(p?.name) || !Array.isArray(p.update) || p.update.length > 1e6)
        return; const d = files().get(p.name); if (!d)
        return; try {
        Y.applyUpdate(d, Uint8Array.from(p.update));
        persist();
        s.to(room).emit('edit', p);
    }
    catch { } });
    s.on('cursor', p => { if (room && valid(p?.file))
        s.to(room).emit('cursor', { ...p, id: s.id, name }); });
    s.on('transfer', p => { const t = io.sockets.sockets.get(p?.to); if (room && t?.data.room === room && valid(p.name) && typeof p.content === 'string' && p.content.length <= 500000)
        t.emit('transfer', { name: p.name, content: p.content, from: name }); });
    s.on('group', () => { if (room)
        joinCall('call:' + room); });
    s.on('private-invite', id => { const t = io.sockets.sockets.get(id); if (room && t?.data.room === room && id !== s.id) {
        t.data.inviter = s.id;
        t.emit('private-invite', { id: s.id, name });
    } });
    s.on('private-accept', id => { const t = io.sockets.sockets.get(id); if (room && s.data.inviter === id && t?.data.room === room) {
        delete s.data.inviter;
        const c = 'private:' + [id, s.id].sort().join(':');
        t.emit('private-start', c);
        s.emit('private-start', c);
        t.data.allowed = c;
        s.data.allowed = c;
    } });
    s.on('private-join', c => { if (typeof c === 'string' && s.data.allowed === c) {
        delete s.data.allowed;
        joinCall(c);
    } });
    s.on('signal', p => { const t = io.sockets.sockets.get(p?.to); if (t && s.data.call && t.data.call === s.data.call)
        t.emit('signal', { from: s.id, description: p.description, candidate: p.candidate }); });
    s.on('leave-call', leaveCall);
    s.on('disconnect', () => { leaveCall(); if (room)
        presence(); });
});
const PORT = Number(process.env.PORT || 3000);
http.listen(PORT, '0.0.0.0', () => {
    console.log('====================================');
    console.log('CodeLink Studio - Backend');
    console.log(`Porta: ${PORT}`);
    console.log(`Ambiente: ${process.env.NODE_ENV || 'development'}`);
    console.log(`Armazenamento: ${storage}`);
    console.log('Origens autorizadas:', allowedOrigins);
    console.log('====================================');
});
