// @soliton/ui — Soliton React Native design system (Calm Momentum).

// Theme
export { createTheme, type Theme, type CreateThemeOptions } from './theme/createTheme';
export { ThemeProvider, useTheme, type ThemeProviderProps } from './theme/ThemeProvider';

// Hooks
export { useReducedMotion } from './hooks/useReducedMotion';

// Mascot: Puff (state model, art and copy from @soliton/mascot; RN renderer here)
export {
  MASCOT_STATES,
  MASCOT_SIGNALS,
  PUFF_STATES,
  PUFF_MESSAGES,
  PUFF_PALETTE,
  mascotLabel,
  mascotStateForSignal,
  resolveMascotView,
  toMascotState,
  toPuffState,
  isMascotState,
  ownerGreeting,
  puffText,
  type PuffMachineEvent,
  type PuffFrame,
  type MascotState,
  type MascotSignal,
  type MascotView,
  type PuffState,
  type PuffEvent,
} from '@soliton/mascot';
export {
  PuffMascot,
  PuffMessage,
  PUFF_SIZES,
  Mascot,
  type PuffMascotProps,
  type PuffMessageProps,
  type PuffSize,
  type MascotProps,
} from './mascot/Mascot';
export { isPuffVectorAvailable } from './mascot/PuffArt';
export {
  PuffSettingsProvider,
  usePuffSettings,
  DEFAULT_PUFF_SETTINGS,
  type PuffSettings,
} from './mascot/PuffSettings';
export { usePuffMachine, type PuffMachineHandle } from './mascot/usePuffMachine';
export {
  usePuffMessage,
  resetPuffMessageSession,
  type PuffMessageHandle,
} from './mascot/usePuffMessage';

// Buttons
export {
  resolveButtonStyle,
  type ButtonVariant,
  type ButtonStyleParts,
} from './components/button/buttonStyles';
export { Button, type ButtonProps } from './components/button/Button';
export { IconButton, type IconButtonProps } from './components/button/IconButton';

// Status
export { statusVisual, type StatusKind, type StatusVisual } from './components/status/statusConfig';
export { Status, type StatusProps } from './components/status/Status';
export { Chip, type ChipProps } from './components/status/Chip';

// Layout primitives
export {
  Card,
  Divider,
  Avatar,
  Skeleton,
  type CardProps,
  type AvatarProps,
  type SkeletonProps,
} from './components/layout';

// Feedback
export { Toast, Sheet, type ToastProps, type SheetProps } from './components/feedback';

// States
export {
  EmptyState,
  ErrorState,
  LoadingState,
  type EmptyStateProps,
  type ErrorStateProps,
  type LoadingStateProps,
} from './components/states';

// Input
export { Input, type InputProps } from './components/Input';

// Domain components
export {
  SalonCard,
  ServiceRow,
  QueueGlyph,
  EtaBlock,
  TokenCard,
  type SalonCardProps,
  type ServiceRowProps,
  type QueueGlyphProps,
  type EtaBlockProps,
  type TokenCardProps,
} from './components/domain';
