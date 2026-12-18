
import Link from 'next/link';

export default function Page() {
  return (
    <main style={{ padding: 32, fontFamily: 'system-ui, sans-serif' }}>
      <h1>管理メニュー</h1>

      <Link href="/mes/union">
        UNION管理ページ
      </Link>
    </main>
  );
}
