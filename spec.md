# AirTouch

## Current State
New project. No existing code.

## Requested Changes (Diff)

### Add
- Dark-themed single-page web app simulating the AirTouch Android concept
- Camera preview window using browser WebRTC API
- Gesture control section with start/stop button and detected gesture display
- Voice control toggle with Web Speech API for recognizing "Open YouTube", "Open WhatsApp", "Open Camera" commands
- Simulated gesture recognition (swipe left, swipe right, open palm) with visual feedback
- Status panel showing active mode (gesture/voice), detected command/gesture text
- Mobile-first layout resembling an Android app UI

### Modify
N/A

### Remove
N/A

## Implementation Plan
1. Set up dark OKLCH design tokens (deep blacks, cyan/teal accent, Satoshi font)
2. Build main App layout: header with logo, camera preview card, gesture/voice control panels
3. Implement camera access via `navigator.mediaDevices.getUserMedia`
4. Implement gesture simulation: mouse/touch swipe detection on camera preview with labeled gesture output
5. Implement voice control via Web Speech API (`SpeechRecognition`) with toggle
6. Show detected gesture and voice command as overlay text on camera preview
7. Add animated status indicators for active gesture/voice modes
