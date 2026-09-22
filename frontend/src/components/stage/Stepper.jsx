export default function Stepper({ steps, current }) {
  return (
    <div className="flex items-center w-full overflow-x-auto pb-2">
      {steps.map((label, i) => {
        const isCompleted = i < current;
        const isCurrent = i === current;

        return (
          <div key={i} className="flex items-center shrink-0">
            {/* Circle */}
            <div className="flex flex-col items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold border-2 transition ${
                isCompleted ? 'bg-green-100 border-green-500 text-green-700'
                : isCurrent ? 'bg-brand-100 border-brand-500 text-brand-700 ring-2 ring-brand-200'
                : 'bg-slate-100 border-slate-300 text-slate-400'
              }`}>
                {isCompleted ? '✓' : i + 1}
              </div>
              <span className={`text-[10px] mt-1 whitespace-nowrap text-center max-w-[64px] leading-tight ${
                isCurrent ? 'text-brand-700 font-medium' : 'text-slate-400'
              }`}>
                {label}
              </span>
            </div>

            {/* Connector */}
            {i < steps.length - 1 && (
              <div className={`w-6 sm:w-10 h-0.5 mx-1 mt-[-14px] ${
                isCompleted ? 'bg-green-400' : 'bg-slate-200'
              }`} />
            )}
          </div>
        );
      })}
    </div>
  );
}