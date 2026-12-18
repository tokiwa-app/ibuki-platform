
export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const { orderNumber } = await request.json();

    if (!/^\d{1,9}$/.test(orderNumber)) {
      return Response.json({
        success: false,
        message: '発注番号が不正です',
      });
    }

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
    const invoiceUrl =
      'https://upc.artunion.co.jp:8002/upc_top/inet_tehai/nohinsho_list.asp';

    const invoiceResponse = await fetch(invoiceUrl, {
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
    });

    const invoiceHtml = new TextDecoder('shift_jis')
      .decode(await invoiceResponse.arrayBuffer());

    if (
      !invoiceResponse.ok ||
      !invoiceHtml.includes('HACHUFromY') ||
      !invoiceHtml.includes('HACHUNOFrom')
    ) {
      return Response.json({
        success: false,
        message: '納品書検索画面取得失敗',
      });
    }

    // ASPサーバーのCookie取得
    const aspCookies = invoiceResponse.headers.getSetCookie()
      .map(cookie => cookie.split(';')[0])
      .join('; ');

    // 発注番号で検索
    const searchParams = new URLSearchParams({
      searchReq: '1',
      HACHU_NO: '',
      CANSEL_NO: '',
      HACHU_CNT: '',
      CANSEL_CNT: '',
      I_vc_TRICODE: '008016',
      I_vc_JIGCODE: '000',
      I_vc_SEQ_NO: seqNo,
      HACHUFromY: '2001',
      HACHUFromM: '01',
      HACHUFromD: '01',
      HACHUToY: '2099',
      HACHUToM: '12',
      HACHUToD: '31',
      NOKIFromY: '2001',
      NOKIFromM: '01',
      NOKIFromD: '01',
      NOKIToY: '2099',
      NOKIToM: '12',
      NOKIToD: '31',
      HACHUNOFrom: orderNumber,
      HACHUNOTo: orderNumber,
    });

    // 日本語パラメータ（Shift_JIS）
    const searchBody =
      searchParams.toString() +
      '&%88%F3%8D%FC%8F%F3%8B%B5=%91S%82%C4' +
      '&%93%60%95%5B%8E%ED%97%DE=%91S%82%C4' +
      '&%88%F3%8D%FC%8C%60%8E%AE=%96%BE%8D%D7';

    const searchResponse = await fetch(invoiceUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': aspCookies,
        'Referer': invoiceUrl,
        'Origin': 'https://upc.artunion.co.jp:8002',
      },
      body: searchBody,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });

    const searchHtml = new TextDecoder('shift_jis')
      .decode(await searchResponse.arrayBuffer());

    const targetNumber = orderNumber.padStart(9, '0');

    const selectHtml = searchHtml.match(
      /<select\b[^>]*name=["']?nohin_list["']?[\s>][\s\S]*?<\/select>/i
    )?.[0] || '';

    const found = new RegExp(
      `<option\\b[^>]*value=["']?${targetNumber}["'\\s>]`,
      'i'
    ).test(selectHtml);

    if (!searchResponse.ok || !found) {
      return Response.json({
        success: false,
        message: '納品書検索失敗',
      });
    }

    // 検索結果のCookieを反映
    const cookieMap = new Map();

    for (const cookie of [
      ...aspCookies.split('; '),
      ...searchResponse.headers.getSetCookie()
        .map(cookie => cookie.split(';')[0]),
    ]) {
      const index = cookie.indexOf('=');

      if (index > 0) {
        cookieMap.set(cookie.slice(0, index), cookie);
      }
    }

    const printCookies =
      [...cookieMap.values()].join('; ');

    // 検索結果から印刷用パラメータを取得
    const printParams = new URLSearchParams(searchParams);

    for (const name of [
      'HACHU_NO',
      'CANSEL_NO',
      'HACHU_CNT',
      'CANSEL_CNT',
    ]) {
      const tags = searchHtml.match(/<input\b[^>]*>/gi) || [];

      const tag = tags.find(tag =>
        new RegExp(
          `\\bname=["']?${name}["'\\s>]`,
          'i'
        ).test(tag)
      );

      const value = tag?.match(
        /\bvalue=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i
      );

      if (!value) {
        return Response.json({
          success: false,
          message: `印刷パラメータ取得失敗：${name}\n` +
          (searchHtml.match(/.{0,100}HACHU_NO.{0,200}/gi) || [])
            .slice(0, 10)
            .join('\n'),
        });
      }

      printParams.set(
        name,
        value[1] ?? value[2] ?? value[3] ?? ''
      );
    }

    printParams.set('nohin_list', targetNumber);

    const printBody =
      printParams.toString() +
      '&%88%F3%8D%FC%8F%F3%8B%B5=%91S%82%C4' +
      '&%93%60%95%5B%8E%ED%97%DE=%91S%82%C4' +
      '&%88%F3%8D%FC%8C%60%8E%AE=%96%BE%8D%D7';

    // 納品書PDF取得
    const pdfResponse = await fetch(
      'https://upc.artunion.co.jp:8002/upc_top/inet_tehai/nohinsho_print.asp',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Cookie': printCookies,
          'Referer': invoiceUrl,
          'Origin': 'https://upc.artunion.co.jp:8002',
        },
        body: printBody,
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(30000),
      }
    );

    const pdfBuffer = Buffer.from(
      await pdfResponse.arrayBuffer()
    );

    const isPdf =
      pdfResponse.ok &&
      pdfBuffer.subarray(0, 5).toString() === '%PDF-';

    return Response.json({
      success: isPdf,
      message: isPdf
        ? `PDF取得成功：${pdfBuffer.length} bytes`
        : `PDF取得失敗 (${pdfResponse.status})`,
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
