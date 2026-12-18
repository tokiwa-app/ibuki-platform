
export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const response = await fetch(
      'https://union2.artunion.co.jp/uis/upc/upc_top.auth',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Referer': 'https://union2.artunion.co.jp/uis/upc/upc_top.login',
          'Origin': 'https://union2.artunion.co.jp',
        },
        body: new URLSearchParams({
          I_WORD1: '008016-000',
          I_WORD2: 'simooka0',
        }),
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(15000),
      }
    );

    const html = await response.text();

    const success =
      response.ok &&
      html.includes('menuForm') &&
      html.includes('upc_top.menu');

    return Response.json({
      success,
      status: response.status,
      message: success
        ? 'UNIONログイン成功'
        : 'UNIONログイン未確認',
    });

  } catch {
    return Response.json(
      { success: false, message: '通信エラー' },
      { status: 500 }
    );
  }
}
