import { NAMES, about, standalone } from '../../lib/drawings.mjs';
export const getStaticPaths = () => NAMES.map((n) => ({ params: { name: about(n).file }, props: { n } }));
export const GET = ({ props }) => new Response(standalone(props.n), { headers: { 'Content-Type': 'image/svg+xml' } });
