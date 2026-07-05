const express = require('express');
const aiRouter = require('./routes/ai');

const app = express();
const port = process.env.PORT || 3001;

app.use(express.json());

app.get('/api/health', (_request, response) => {
  response.json({ ok: true, service: 'backend' });
});

app.use('/api/ai', aiRouter);

app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});