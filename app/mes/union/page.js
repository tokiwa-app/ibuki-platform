
'use client';

import { useState } from 'react';

export default function UnionPage() {
  const [orderNumber, setOrderNumber] = useState('');

  const handleClick = async () => {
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

      const data = await res.json();
      alert(data.message);
    } catch {
      alert('通信エラー');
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
        disabled={!orderNumber.trim()}
        style={{ padding: '8px 16px', marginLeft: 8 }}
      >
        納品書取得
      </button>
    </main>
  );
}
