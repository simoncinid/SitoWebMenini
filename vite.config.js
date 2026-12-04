import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import loginPatientHandler from './api/patient/login.js';
import logoutPatientHandler from './api/patient/logout.js';
import patientResourceHandler from './api/patient/[resource].js';
import operatorResourceHandler from './api/operator/[resource].js';
async function readJsonBody(request) {
    if (!request.method || request.method === 'GET' || request.method === 'HEAD') {
        return undefined;
    }
    const nodeBuffer = globalThis.Buffer;
    const chunks = [];
    for await (const chunk of request) {
        chunks.push(nodeBuffer.isBuffer(chunk) ? chunk : nodeBuffer.from(chunk));
    }
    if (!chunks.length) {
        return undefined;
    }
    try {
        return JSON.parse(nodeBuffer.concat(chunks).toString('utf8'));
    }
    catch {
        return undefined;
    }
}
function prepareResponse(response) {
    // Keep the native writable response so document streaming works in development.
    response.status = (code) => {
        response.statusCode = code;
        return response;
    };
    response.json = (payload) => {
        response.end(JSON.stringify(payload));
        return response;
    };
    return response;
}
function patientApiDevPlugin(env) {
    return {
        name: 'patient-api-dev-routes',
        apply: 'serve',
        configureServer(server) {
            server.middlewares.use(async (request, response, next) => {
                const [pathname, search] = (request.url ?? '/').split('?', 2);
                const isOperator = pathname.startsWith('/api/operator/');
                if (!isOperator && !pathname.startsWith('/api/patient/')) {
                    next();
                    return;
                }
                const isLoopback = ['::1', '127.0.0.1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress);
                if (!isLoopback) {
                    response.statusCode = 403;
                    response.end();
                    return;
                }
                const body = await readJsonBody(request);
                const apiRequest = {
                    localDevelopment: { origin: `http://${request.headers.host}`, env },
                    method: request.method,
                    headers: request.headers,
                    body,
                    query: { ...Object.fromEntries(new globalThis.URLSearchParams(search)), resource: pathname.split('/').filter(Boolean).at(-1) },
                };
                const apiResponse = prepareResponse(response);
                try {
                    if (isOperator) {
                        await operatorResourceHandler(apiRequest, apiResponse);
                    }
                    else if (pathname === '/api/patient/login') {
                        await loginPatientHandler(apiRequest, apiResponse);
                    }
                    else if (pathname === '/api/patient/logout') {
                        await logoutPatientHandler(apiRequest, apiResponse);
                    }
                    else {
                        await patientResourceHandler(apiRequest, apiResponse);
                    }
                }
                catch {
                    if (!response.headersSent) {
                        response.statusCode = 500;
                        response.setHeader('Content-Type', 'application/json; charset=utf-8');
                        response.end(JSON.stringify({ error: 'PATIENT_API_UNAVAILABLE' }));
                    }
                }
            });
        },
    };
}
export default defineConfig(({ command, mode }) => {
    const nodeProcess = globalThis.process;
    const plugins = [react()];
    if (command === 'serve') {
        const env = loadEnv(mode, nodeProcess.cwd(), ['PATIENT_', 'LOGIX_API_TOKEN', 'CHAT_', 'OPENAI_']);
        return { plugins: [...plugins, patientApiDevPlugin(env)] };
    }
    return { plugins };
});
