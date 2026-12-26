import {
  TIME_MAX_HOUR,
  TIME_MIN_HOUR,
  evaluateSolarState,
} from '../config/timeOfDay';

interface TimeOfDaySliderProps {
  timeHour: number;
  onChangeTimeHour: (nextHour: number) => void;
}

const MARKERS = [
  { hour: 6.0, label: 'Sunrise' },
  { hour: 12.0, label: 'Noon' },
  { hour: 18.5, label: 'Sunset' },
  { hour: 22.0, label: 'Night' },
];

/**
 * Minimal, luxury dark-navy & champagne-gold horizontal Time-of-Day timeline slider.
 * Replaces discrete Day / Blue Hour / Night buttons with smooth 6:00 AM - 10:00 PM scrubbing.
 */
export function TimeOfDaySlider({
  timeHour,
  onChangeTimeHour,
}: TimeOfDaySliderProps) {
  const solar = evaluateSolarState(timeHour);
  const pct = ((timeHour - TIME_MIN_HOUR) / (TIME_MAX_HOUR - TIME_MIN_HOUR)) * 100;

  return (
    <div
      id="time-of-day-slider"
      style={{
        backgroundColor: 'rgba(17, 24, 39, 0.88)',
        borderColor: 'rgba(200, 169, 106, 0.32)',
      }}
      className="pointer-events-auto rounded-xl border px-3.5 py-2 shadow-xl backdrop-blur-md w-[235px] sm:w-[270px]"
    >
      {/* Dynamic Time + Solar Phase Readout */}
      <div className="flex items-center justify-between text-[11px] mb-1.5">
        <span
          style={{ color: '#F8FAFC' }}
          className="font-semibold tracking-wide tabular-nums"
        >
          {solar.formattedTime}
        </span>
        <span
          style={{ color: '#C8A96A' }}
          className="text-[9px] font-semibold uppercase tracking-[0.2em]"
        >
          {solar.label}
        </span>
      </div>

      {/* Smooth Horizontal Timeline Track */}
      <div className="relative flex items-center h-4">
        <div className="absolute inset-x-0 h-[3px] rounded-full bg-slate-700/80 overflow-hidden">
          <div
            style={{
              width: `${pct}%`,
              background: 'linear-gradient(90deg, #f7b97e 0%, #C8A96A 55%, #8cb2eb 100%)',
            }}
            className="h-full rounded-full transition-[width] duration-75"
          />
        </div>
        <input
          id="input-time-slider"
          type="range"
          min={TIME_MIN_HOUR}
          max={TIME_MAX_HOUR}
          step={0.05}
          value={timeHour}
          onChange={(e) => onChangeTimeHour(Number(e.target.value))}
          aria-label="Time of day sunlight slider"
          className="relative z-10 w-full cursor-pointer appearance-none bg-transparent
            [&::-webkit-slider-thumb]:appearance-none
            [&::-webkit-slider-thumb]:h-3.5
            [&::-webkit-slider-thumb]:w-3.5
            [&::-webkit-slider-thumb]:rounded-full
            [&::-webkit-slider-thumb]:bg-[#C8A96A]
            [&::-webkit-slider-thumb]:border-2
            [&::-webkit-slider-thumb]:border-[#111827]
            [&::-webkit-slider-thumb]:shadow-md
            [&::-moz-range-thumb]:h-3.5
            [&::-moz-range-thumb]:w-3.5
            [&::-moz-range-thumb]:rounded-full
            [&::-moz-range-thumb]:bg-[#C8A96A]
            [&::-moz-range-thumb]:border-2
            [&::-moz-range-thumb]:border-[#111827]"
        />
      </div>

      {/* Subtle Sunrise / Noon / Sunset / Night indicators */}
      <div className="flex items-center justify-between mt-0.5 text-[9px] text-[#AAB4C5]/85 select-none">
        {MARKERS.map((m) => (
          <span key={m.label}>{m.label}</span>
        ))}
      </div>
    </div>
  );
}
