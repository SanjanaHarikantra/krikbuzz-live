
import {
  LayoutDashboard,
  Trophy,
  Target,
  MessageCircle,
  Sparkles,
  Settings,
} from "lucide-react";

const menuItems = [
  { name: "Dashboard", icon: LayoutDashboard, link: "#dashboard" },
  { name: "Matches", icon: Trophy, link: "#matches" },
  { name: "Predictions", icon: Target, link: "#predictions" },
  { name: "Fan Chat", icon: MessageCircle, link: "#chat" },
  { name: "Ask AI", icon: Sparkles, link: "#ask-ai" },
];

function Sidebar() {
  return (
    <aside
      aria-label="Primary"
      className="hidden w-64 shrink-0 self-stretch border-r border-slate-800 bg-[#0b1422] lg:block"
    >

      <div className="sticky top-16 flex max-h-[calc(100vh-4rem)] flex-col overflow-y-auto p-5">

        <p className="mb-5 px-3 text-xs font-bold uppercase tracking-widest text-slate-500">
          Main Menu
        </p>

        <nav className="space-y-2" aria-label="Dashboard sections">
          {menuItems.map((item, index) => {
            const Icon = item.icon;

            return (
              <a
                key={item.name}
                href={item.link}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-emerald-400 ${
                  index === 0
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon size={19} aria-hidden="true" />
                {item.name}
              </a>
            );
          })}
        </nav>

        <div className="mt-8 border-t border-slate-800 pt-5">
          <a
            href="#settings"
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <Settings size={19} />
            Settings
          </a>
        </div>

        <div className="mt-8 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
          <Sparkles className="mb-3 text-emerald-400" size={24} />

          <h3 className="font-bold text-white">
            AI Match Center
          </h3>

          <p className="mt-2 text-xs leading-5 text-slate-400">
            Get intelligent match insights and cricket predictions.
          </p>
        </div>

      </div>
    </aside>
  );
}

export default Sidebar;
