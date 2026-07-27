import express from 'express';
import { createLeadValidators } from './src/middleware/validators.js';
import { validate } from './src/middleware/validate.js';
import { createLead } from './src/controllers/leads.controller.js';
import multer from 'multer';

const app = express();
app.use(express.json());

// Mock requireEmployee
const mockAuth = (req, res, next) => {
  req.user = { employeeId: 1 };
  next();
};

const upload = multer();

app.post('/api/leads', mockAuth, upload.none(), createLeadValidators, validate, createLead);

const PORT = 4001;
app.listen(PORT, async () => {
  console.log(`Test server running on ${PORT}`);
  try {
    // Node 18 fetch
    const fd = new global.FormData();
    fd.append('clientName', 'Test Client');
    fd.append('country', 'US');
    fd.append('countryCode', '1');
    fd.append('phone', '1234567890');
    fd.append('sources', 'My Friend, John');
    fd.append('sourceLink', 'https://facebook.com/test');
    fd.append('meetingDate', new Date().toISOString());

    const res = await global.fetch(`http://localhost:${PORT}/api/leads`, {
      method: 'POST',
      body: fd
    });
    console.log('Status:', res.status);
    console.log('Response:', await res.text());
  } catch(e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
});
