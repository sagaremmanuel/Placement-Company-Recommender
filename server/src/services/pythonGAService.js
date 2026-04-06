import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const runRecommendationWithPython = (preferences, options = {}) =>
  new Promise((resolve, reject) => {
    const pythonBin = process.env.PYTHON_BIN || 'python3';
    const scriptPath = path.resolve(__dirname, '../../python/ga_recommender.py');
    const proc = spawn(pythonBin, [scriptPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    proc.on('error', (error) => {
      reject(new Error(`Failed to start python process: ${error.message}`));
    });

    proc.on('close', (code) => {
      if (!stdout.trim()) {
        reject(new Error(stderr || `Python process exited with code ${code}`));
        return;
      }

      try {
        const parsed = JSON.parse(stdout);
        if (parsed.error) {
          reject(new Error(parsed.error));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new Error(`Invalid python output: ${stdout.slice(0, 300)}`));
      }
    });

    proc.stdin.write(
      JSON.stringify({
        preferences,
        options,
      })
    );
    proc.stdin.end();
  });
