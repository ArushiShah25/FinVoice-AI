require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const setupVoiceProxy = require('./routes/voiceProxy');

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api/auto-populate', require('./routes/autoPopulate'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/budgets', require('./routes/budgets'));

setupVoiceProxy(server);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
