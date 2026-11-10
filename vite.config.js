import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import loginPatientHandler from './api/patient/login.js';
import logoutPatientHandler from './api/patient/logout.js';
import patientResourceHandler from './api/patient/[resource].js';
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
function createVercelResponse(response) {
    const apiResponse = {
        status(code) {
            response.statusCode = code;
            return apiResponse;
        },
        setHeader(name, value) {
            response.setHeader(name, value);
            return apiResponse;
        },
        json(payload) {
            if (!response.getHeader('Content-Type')) {
                response.setHeader('Content-Type', 'application/json; charset=utf-8');
            }
            response.end(JSON.stringify(payload));
            return apiResponse;
        },
        end() {
            response.end();
            return apiResponse;
        },
    };
    return apiResponse;
}
function patientApiDevPlugin() {
    return {
        name: 'patient-api-dev-routes',
        configureServer(server) {
            server.middlewares.use(async (request, response, next) => {
                const pathname = (request.url ?? '/').split('?')[0];
                if (!pathname.startsWith('/api/patient/')) {
                    next();
                    return;
                }
                const body = await readJsonBody(request);
                const apiRequest = {
                    method: request.method,
                    headers: request.headers,
                    body,
                    query: { resource: pathname.split('/').filter(Boolean).at(-1) },
                };
                const apiResponse = createVercelResponse(response);
                try {
                    if (pathname === '/api/patient/login') {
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
export default defineConfig({
    plugins: [react(), patientApiDevPlugin()],
});
