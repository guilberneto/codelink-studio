# CodeLink Studio
Node 22 recomendado. Em dois terminais:

```
cd server
npm install
npm run dev
```

```
cd client
npm install
npm run dev
```

Abra http://localhost:5173 em duas abas, use nomes distintos e a mesma sala. O backend mantém salas em memória. Crie arquivos, edite simultaneamente, clique na margem para breakpoints, selecione main.ts e execute passo a passo. Para depurar sem DOM, remova a última linha do exemplo. Chamadas exigem permissões de câmera/microfone; use fones. Convites privados exigem aceite. Para testar chamadas, prefira dois dispositivos/perfis; em rede externa configure HTTPS, CORS, URL do servidor e TURN.

Limitações: debugger educacional instrumenta instruções de nível superior, não entra em funções/loops nem suporta DOM ou módulos. Endereços são simbólicos. Preview concatena scripts clássicos, não resolve imports. Monaco usa loader CDN padrão. Não há autenticação, persistência após reinício, TURN ou reconexão automática de workspace. Não exponha publicamente sem proteção. A execução de preview usa iframe sandbox e debugger usa worker, mas não constitui isolamento seguro para código hostil; use somente código confiável. Não há garantia de execução completa sem testes locais.
