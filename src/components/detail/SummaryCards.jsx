/**
 * SummaryCards.jsx
 * Kartu ringkasan jumlah data per tab. Klik kartu untuk pindah tab.
 */
export default function SummaryCards({ tabs, activeTab, onSelect }) {
  return (
    <div className="grid grid-cols-5 gap-4 mb-5">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <button
            key={tab.key}
            onClick={() => onSelect(tab.key)}
            className="text-left p-4 rounded-xl bg-white transition-all duration-150"
            style={{
              border:
                activeTab === tab.key
                  ? `2px solid ${tab.color}`
                  : "2px solid #e2e8f0",
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <div
                className="p-2 rounded-lg"
                style={{ background: tab.bg }}
              >
                <Icon size={15} style={{ color: tab.color }} />
              </div>
              <span
                className="text-xs font-bold"
                style={{ color: tab.color }}
              >
                {tab.data.length}
              </span>
            </div>
            <p className="text-xs font-bold" style={{ color: "#1e293b" }}>
              {tab.label}
            </p>
          </button>
        );
      })}
    </div>
  );
}
