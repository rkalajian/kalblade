import type { APIRoute } from 'astro';
import { handleApi } from '../../server/router';

export const prerender = false;

export const ALL: APIRoute = ({ request }) => handleApi(request);
