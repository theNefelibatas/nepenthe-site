import { GET as getImage } from 'astro/assets/endpoint/dev';
import type { APIRoute } from 'astro';

// Content can change without changing the path or dimensions during local editing.
export const GET: APIRoute = async context => {
    const response = await getImage(context);
    response.headers.set('Cache-Control', 'no-cache');
    return response;
};
