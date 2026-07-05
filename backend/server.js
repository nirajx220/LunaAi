const express = require('express');
const aiRouter = require('./routes/ai');
const agentRouter = require('./routes/agent');

const app = express();
const port = process.env.PORT || 3001;

app.use(express.json());

app.get('/api/health', (_request, response) => {
  response.json({ ok: true, service: 'backend' });
});

app.use('/api/ai', aiRouter);
app.use('/api/agent', agentRouter);

app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});