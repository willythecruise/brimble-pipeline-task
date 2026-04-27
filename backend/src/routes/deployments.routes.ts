import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import multer from 'multer';
import { db } from '../config/db';
import { logStreamer } from '../utils/logStream';
import { startDeployment } from '../services/pipeline.service';

const router = Router();
const upload = multer({ dest: process.env.TMP_DIR || '/tmp/uploads' });

router.post('/', upload.single('project'), (req, res) => {
    const { repoUrl } = req.body;
    const id = uuidv4().slice(0, 8); // short id

    db.prepare(`INSERT INTO deployments (id, repoUrl, status) VALUES (?, ?, ?)`).run(
        id, 
        repoUrl || 'UPLOADED_FILE', 
        'pending'
    );

    res.status(201).json({ id, status: 'pending' });

    // Kick off deployment
    if (req.file) {
        startDeployment(id, 'upload', req.file.path).catch(console.error);
    } else if (repoUrl) {
        startDeployment(id, 'url', repoUrl).catch(console.error);
    }
});

router.get('/', (req, res) => {
    const rows = db.prepare(`SELECT * FROM deployments ORDER BY createdAt DESC`).all();
    res.json(rows);
});

router.get('/:id/logs', (req, res) => {
    const { id } = req.params;

    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
    });

    // Send history
    const history = db.prepare(`SELECT message FROM logs WHERE deploymentId = ? ORDER BY createdAt ASC`).all(id) as { message: string }[];
    history.forEach(row => {
        res.write(`data: ${JSON.stringify({ message: row.message })}\n\n`);
    });

    const onLog = (message: string) => {
        const payload = JSON.stringify({ message });
        res.write(`data: ${payload}\n\n`);
    };

    logStreamer.on(`log-${id}`, onLog);

    req.on('close', () => {
        logStreamer.removeListener(`log-${id}`, onLog);
    });
});

export default router;
