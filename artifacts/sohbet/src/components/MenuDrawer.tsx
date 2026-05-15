import { useLocation } from "wouter";

interface MenuDrawerProps {
  open: boolean;
  onClose: () => void;
}

const menuItems = [
  { label: "Sohbet", path: "/" },
  { label: "Kurallar", path: "/kurallar" },
  { label: "Kullanım Sözleşmesi", path: "/kullanim-sozlesmesi" },
  { label: "Gizlilik Politikası", path: "/gizlilik-politikasi" },
  { label: "Site Tanıtımı", path: "/site-tanitimi" },
  { label: "Hakkımızda", path: "/hakkimizda" },
];

export default function MenuDrawer({ open, onClose }: MenuDrawerProps) {
  const [, navigate] = useLocation();

  const handleNav = (path: string) => {
    navigate(path);
    onClose();
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/30"
          onClick={onClose}
        />
      )}
      <div className={`menu-drawer ${open ? "open" : ""}`}>
        <div className="flex justify-between items-center px-5 pb-4 border-b border-white/20">
          <span className="text-white font-bold text-lg">SohbetAbi</span>
          <button
            onClick={onClose}
            className="text-white text-2xl leading-none hover:opacity-70"
          >
            ✕
          </button>
        </div>
        <nav className="mt-2">
          {menuItems.map((item) => (
            <button
              key={item.path}
              onClick={() => handleNav(item.path)}
              className="w-full text-left text-white text-lg py-4 px-5 hover:bg-white/10 transition-colors border-b border-white/10"
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>
    </>
  );
}
