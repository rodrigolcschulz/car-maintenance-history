import Link from "next/link";
import type { ReactNode } from "react";

type ActivePage = "overview" | "vehicles" | "history";

const navigation: { href: string; label: string; page: ActivePage }[] = [
  { href: "/", label: "Visão geral", page: "overview" },
  { href: "/vehicles", label: "Veículos", page: "vehicles" },
  { href: "/history", label: "Histórico", page: "history" },
];

export default function GarageShell({
  activePage,
  children,
}: {
  activePage: ActivePage;
  children: ReactNode;
}) {
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="Garagem, início">
          <span className="brand-mark" aria-hidden="true">
            G
          </span>
          <span>garagem</span>
        </Link>

        <div className="workspace-label">ESPAÇO PESSOAL</div>
        <nav className="main-nav" aria-label="Navegação principal">
          {navigation.map((item) => (
            <Link
              aria-current={item.page === activePage ? "page" : undefined}
              className={`nav-link${item.page === activePage ? " nav-link-active" : ""}`}
              href={item.href}
              key={item.page}
            >
              <span className="nav-indicator" aria-hidden="true" />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="sidebar-note">
          <span className="note-icon" aria-hidden="true">
            ↗
          </span>
          <p>Seu histórico, pronto para acompanhar cada quilômetro.</p>
        </div>
        <div className="sidebar-footer">MANUTENÇÃO, SEM COMPLICAÇÃO.</div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="breadcrumbs">
            <Link href="/">Garagem</Link>
            <span className="breadcrumb-divider">/</span>
            <strong>{navigation.find((item) => item.page === activePage)?.label}</strong>
          </div>
          <div className="profile-chip">
            <span className="profile-avatar">G</span>
            <span>Minha conta</span>
            <span className="profile-chevron" aria-hidden="true">
              ⌄
            </span>
          </div>
        </header>
        {children}
      </section>
    </main>
  );
}
