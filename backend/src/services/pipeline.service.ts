import { exec, spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { db } from '../config/db';
import { logStreamer } from '../utils/logStream';
import util from 'util';

const execPromise = util.promisify(exec);

export const startDeployment = async (deploymentId: string, type: 'url' | 'upload', payload: string) => {
  const updateStatus = (status: string, imageTag: string = '') => {
      db.prepare(`UPDATE deployments SET status = ?, imageTag = ? WHERE id = ?`).run(status, imageTag, deploymentId);
  };

  const log = (msg: string) => {
      console.log(`[Deployment ${deploymentId}] ${msg.trim()}`);
      db.prepare(`INSERT INTO logs (deploymentId, message) VALUES (?, ?)`).run(deploymentId, msg);
      logStreamer.emitLog(deploymentId, msg);
  };
  
  try {
      updateStatus('building');
      const workDir = path.join(process.env.TMP_DIR || '/tmp/deployments', deploymentId);
      
      log(`[SYSTEM] Starting deployment ${deploymentId}`);
      
      if (!fs.existsSync(workDir)) {
          fs.mkdirSync(workDir, { recursive: true });
      }
      
      if (type === 'url') {
          log(`[SYSTEM] Cloning repository ${payload}...`);
          await execPromise(`git clone ${payload} ${workDir}`);
          log(`[SYSTEM] Cloned repository successfully.`);
      } else if (type === 'upload') {
          log(`[SYSTEM] Extracting uploaded project...`);
          // payload is filepath
          await execPromise(`unzip -o ${payload} -d ${workDir}`);
          log(`[SYSTEM] Extracted successfully.`);
      }

      const imageTag = `app-${deploymentId}`;
      updateStatus('building', imageTag);
      log(`[SYSTEM] Starting railpack build for image ${imageTag}...`);
      
      // Spawn railpack
      const buildProc = spawn('railpack', ['build', '--name', imageTag, '.'], { 
          cwd: workDir,
          env: { ...process.env, BUILDKIT_HOST: process.env.BUILDKIT_HOST || 'tcp://buildkit:1234' }
      });
      
      buildProc.stdout.on('data', (data) => log(data.toString()));
      buildProc.stderr.on('data', (data) => log(data.toString()));
      
      await new Promise((resolve, reject) => {
          buildProc.on('error', (err) => {
              log(`[ERROR] Failed to start railpack: ${err.message}`);
              reject(err);
          });
          buildProc.on('close', (code) => {
             if (code === 0) {
                 log(`[SYSTEM] Railpack build successful.`);
                 resolve(true);
             } else {
                 reject(new Error(`Railpack exited with code ${code}`));
             }
          });
      });
      
      log(`[SYSTEM] Build complete. Deploying container...`);
      updateStatus('deploying', imageTag);
      
      // Stop and remove existing container if it exists
      try {
          await execPromise(`docker rm -f ${imageTag}`);
      } catch (e) {}

      // Add Caddy labels
      const caddyLabel = `caddy=${imageTag}.localhost`;
      const caddyProxyBase = `caddy.reverse_proxy={{upstreams}}`;
      
      const dockerNetwork = process.env.CADDY_NETWORK || 'brimble-network';
      
      log(`[SYSTEM] Starting container ${imageTag} on network ${dockerNetwork}...`);
      
      const runProc = spawn('docker', [
         'run', '-d', 
         '--name', imageTag,
         '--network', dockerNetwork,
         '-l', caddyLabel,
         '-l', caddyProxyBase,
         imageTag
      ], {
          env: process.env
      });
      
      runProc.stdout.on('data', (data) => log(data.toString()));
      runProc.stderr.on('data', (data) => log(data.toString()));
      
      await new Promise((resolve, reject) => {
          runProc.on('error', (err) => {
              log(`[ERROR] Failed to start docker: ${err.message}`);
              reject(err);
          });
          runProc.on('close', (code) => {
             if (code === 0) {
                 log(`[SYSTEM] Container started successfully.`);
                 resolve(true);
             } else {
                 reject(new Error(`Docker run exited with code ${code}`));
             }
          });
      });
      
      updateStatus('running', imageTag);
      log(`[SYSTEM] Deployment successful! Running at http://${imageTag}.localhost`);
      log(`[SYSTEM] END_OF_STREAM`);
  } catch (error: any) {
      console.error(`[Deployment ${deploymentId}] FAILED:`, error);
      log(`[ERROR] Deployment failed: ${error.message}`);
      updateStatus('failed');
      log(`[SYSTEM] END_OF_STREAM`);
  }
};
