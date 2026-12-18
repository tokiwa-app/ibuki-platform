
'use client';

import { useState } from 'react';

export default function UnionPage() {
  const [orderNumber, setOrderNumber] = useState('');
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    const pdfWindow = window.open('about:blank', '_blank');

    if (!pdfWindow) {
      alert('ポップアップを許可してください');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/mes/union/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          orderNumber: orderNumber.trim(),
        }),
      });

      if (
        res.ok &&
        res.headers.get('content-type')?.includes('application/pdf')
      ) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);

        pdfWindow.location.href = url;

        setTimeout(() => URL.revokeObjectURL(url), 300000);
      } else {
        pdfWindow.close();

        const data = await res.json();
        alert(data.message);
      }
    } catch {
      pdfWindow.close();
      alert('通信エラー');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{ padding: 32 }}>
      <h1>UNION管理</h1>

      <input
        type="text"
        placeholder="発注番号"
        value={orderNumber}
        onChange={(e) => setOrderNumber(e.target.value)}
        style={{ padding: 8, width: 240 }}
      />

      <button
        onClick={handleClick}
        disabled={loading || !orderNumber.trim()}
        style={{ padding: '8px 16px', marginLeft: 8 }}
      >
        {loading ? '取得中...' : '納品書取得'}
      </button>
    </main>
  );
}
