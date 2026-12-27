import React from 'react';

export {
  Sun,
  Moon,
  Monitor,
  Calendar,
  CalendarDays,
  CheckSquare,
  BarChart3,
  Settings,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  User,
  BookOpen,
  Sparkles,
  Check,
  AlertTriangle,
  Bell,
  Play,
  Pause,
  RotateCcw,
  Trash2,
  Edit3,
  Layers,
  Wind,
  Timer,
  Upload,
  FileText,
  Loader2,
  Undo2,
} from 'lucide-react';

/** Minimal geometric prism brand mark for 课迹 (zero emoji) */
export const PrismMark: React.FC<{ size?: number; color?: string }> = ({
  size = 20,
  color = '#ffffff',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M12 3L20.5 18.2C20.8 18.8 20.4 19.5 19.7 19.5H4.3C3.6 19.5 3.2 18.8 3.5 18.2L12 3Z"
      stroke={color}
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path
      d="M12 3L12 19.5M7.8 12.6L16.2 12.6"
      stroke={color}
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeOpacity="0.72"
    />
  </svg>
);
