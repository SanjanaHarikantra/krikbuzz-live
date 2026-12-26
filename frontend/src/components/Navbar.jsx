
import {
  Activity,
  Bell,
  Menu,
  User,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isAdmin = user?.role === "admin";

  return (
    <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-slate-800 bg-[#0b1422] px-5 md:px-8">

      <Link to="/" className="flex items-center gap-3">
        <div className="rounded-xl bg-emerald-500 p-2">
          <Activity size={22} className="text-slate-950" />
        </div>

        <h1 className="text-xl font-extrabold tracking-tight">
          Krik<span className="text-emerald-400">buzz</span>
        </h1>

        <span className="rounded bg-red-500/15 px-2 py-1 text-[10px] font-bold text-red-400">
          LIVE
        </span>
      </Link>

      <nav className="hidden items-center gap-8 text-sm font-medium text-slate-400 md:flex">
        <Link to="/" className="hover:text-emerald-400">
          Dashboard
        </Link>

        <a href="#matches" className="hover:text-white">
          Matches
        </a>

        <a href="#predictions" className="hover:text-white">
          Predictions
        </a>

        <a href="#leaderboard" className="hover:text-white">
          Leaderboard
        </a>

        {isAdmin && (
          <Link
            to="/admin"
            className="flex items-center gap-2 text-amber-400 hover:text-amber-300"
          >
            <ShieldCheck size={16} />
            Admin
          </Link>
        )}
      </nav>

      <div className="flex items-center gap-4">
        <button
          type="button"
          className="text-slate-400 hover:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
          aria-label="Notifications"
        >
          <Bell size={20} aria-hidden="true" />
        </button>

        {user ? (
          <>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-white">
                {user.name || user.email}
              </p>
              <p className="text-xs capitalize text-slate-400">
                {user.role || "fan"}
              </p>
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-lg bg-red-500/10 px-4 py-2 text-sm font-bold text-red-400 hover:bg-red-500/20"
            >
              <LogOut size={17} />
              Logout
            </button>
          </>
        ) : (
          <Link
            to="/login"
            className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400"
          >
            <User size={17} />
            Login
          </Link>
        )}

        <button className="text-slate-300 md:hidden">
          <Menu size={22} />
        </button>
      </div>
    </header>
  );
}

export default Navbar;
