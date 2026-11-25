export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const upstream = await fetch(
      `${process.env.CERA_API_URL || 'http://127.0.0.1:8000'}/api/datasets/${encodeURIComponent(id)}/download`,
      { cache: 'no-store', signal: AbortSignal.timeout(15000) },
    );
    if (!upstream.ok || !upstream.body) return new Response('Dataset not found', { status: 404 });
    return new Response(upstream.body, {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition':
          upstream.headers.get('content-disposition') ?? `attachment; filename="cera_${id}.csv"`,
      },
    });
  } catch {
    return new Response('The data service is not running', { status: 503 });
  }
}
