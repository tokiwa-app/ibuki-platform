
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

    if (!response.ok || !html.includes('menuForm')) {
      return Response.json({
        success: false,
        message: 'UNIONログイン失敗',
      });
    }

    const cookies = response.headers.getSetCookie()
      .map(cookie => cookie.split(';')[0])
      .join('; ');

    const params = new URLSearchParams({
      I_vc_TRICODE: '008016',
      I_vc_JIGCODE: '000',
      I_vc_WEB_FLG: '1',
      I_v_MODE: '1',
    });

    const menuResponse = await fetch(
      `https://union2.artunion.co.jp/uis/upc/inet_tehai.menu?${params}`,
      {
        headers: {
          Cookie: cookies,
          Referer: 'https://union2.artunion.co.jp/uis/upc/inet_tehai.main',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      }
    );

    const menuHtml = new TextDecoder('shift_jis')
      .decode(await menuResponse.arrayBuffer());

    const seqNo = menuHtml.match(
      /name=["']I_vc_SEQ_NO["'][^>]*value=["']([^"']+)["']/i
    )?.[1];

    if (!menuResponse.ok || !seqNo) {
      return Response.json({
        success: false,
        message: 'SEQ_NO取得失敗',
      });
    }

    // 納品書検索画面へ接続
    const invoiceResponse = await fetch(
      'https://upc.artunion.co.jp:8002/upc_top/inet_tehai/nohinsho_list.asp',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Referer': 'https://union2.artunion.co.jp/uis/upc/inet_tehai.menu',
          'Origin': 'https://union2.artunion.co.jp',
        },
        body: new URLSearchParams({
          searchReq: '0',
          I_vc_TRICODE: '008016',
          I_vc_JIGCODE: '000',
          I_vc_SEQ_NO: seqNo,
          I_vc_WEB_FLG: '1',
        }),
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(15000),
      }
    );

    const invoiceHtml = new TextDecoder('shift_jis')
      .decode(await invoiceResponse.arrayBuffer());

    const success =
      invoiceResponse.ok &&
      invoiceHtml.includes('HACHUFromY') &&
      invoiceHtml.includes('HACHUNOFrom');

    return Response.json({
      success,
      status: invoiceResponse.status,
      message: success
        ? '納品書検索画面取得成功'
        : `納品書検索画面取得失敗 (${invoiceResponse.status})`,
    });

  } catch (error) {
    return Response.json(
      {
        success: false,
        message: `通信エラー: ${error.message}`,
      },
      { status: 500 }
    );
  }
}
