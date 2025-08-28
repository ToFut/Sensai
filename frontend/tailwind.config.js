/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: {
    relative: true,
    files: [
      "./src/components/**/*.{js,jsx}",
      "./src/hooks/**/*.js",
      "./src/models/**/*.js",
      "./src/pages/**/*.{js,jsx}",
      "./src/utils/**/*.js",
      "./src/*.jsx",
      "./index.html",
      "./node_modules/@tremor/**/*.{js,ts,jsx,tsx}"
    ]
  },
  theme: {
    extend: {
      rotate: {
        "270": "270deg",
        "360": "360deg"
      },
      colors: {
        // Discord Color System
        discord: {
          dark: "#202225",      // Main background
          darker: "#2f3136",    // Chat background
          darkest: "#36393f",   // Sidebar
          light: "#40444b",     // Input background
          hover: "rgba(79,84,92,0.32)",     // Hover state
          text: "#dcddde",      // Primary text
          muted: "#96989d",     // Muted text
          channelDefault: "#96989d", // Channel text
          interactiveHover: "#dcddde", // Interactive hover
          accent: "#5865F2",    // Discord Blurple
          green: "#3ba55d",     // Online status
          yellow: "#faa81a",    // Idle status
          red: "#ed4245",       // DND/Error
          purple: "#5865F2",    // Main brand
          nitro: "#ff73fa",     // Nitro pink
          boost: "#f47fff",     // Boost gradient
        },
        
        // Keep primary for components
        primary: {
          50: "#eef2ff",
          100: "#e0e7ff",
          200: "#c7d2fe",
          300: "#a5b4fc",
          400: "#818cf8",
          500: "#5865F2",  // Discord Blurple
          600: "#4c1d95",
          700: "#3730a3",
          800: "#312e81",
          900: "#1e1b4b"
        },
        
        // AI colors with Discord twist
        ai: {
          50: "#f5f3ff",
          100: "#ede9fe",
          200: "#ddd6fe",
          300: "#c4b5fd",
          400: "#a78bfa",
          500: "#8b5cf6",
          600: "#7c3aed",
          700: "#6d28d9",
          800: "#5b21b6",
          900: "#4c1d95"
        },
        
        // Discord grays
        gray: {
          50: "#99aab5",
          100: "#96989d",
          200: "#72767d",
          300: "#5c6067",
          400: "#4f545c",
          500: "#40444b",
          600: "#36393f",
          700: "#2f3136",
          800: "#292b2f",
          900: "#202225",
          950: "#18191c"
        },
        
        // Semantic colors
        success: "#10B981",
        warning: "#F59E0B",
        error: "#EF4444",
        info: "#3B82F6",
        
        // Legacy support (will phase out)
        "black-900": "#030712",
        accent: "#8B5CF6",
        "sidebar-button": "#F5F3FF",
        sidebar: "#FFFFFF",
        "historical-msg-system": "rgba(139, 92, 246, 0.05)",
        "historical-msg-user": "#F5F3FF",
        outline: "#E8EBED",
        "primary-button": "#8B5CF6",
        "cta-button": "#7C3AED",
        secondary: "#F6F8FA",
        "dark-input": "#FAFBFC",
        "mobile-onboarding": "#FFFFFF",
        "dark-highlight": "#F5F3FF",
        "dark-text": "#111827",
        description: "#6B7280",
        "x-button": "#9CA3AF",
        royalblue: "#3B82F6",
        purple: "#8B5CF6",
        magenta: "#EC4899",
        danger: "#EF4444",
        error: "#DC2626",
        warn: "#F59E0B",
        success: "#10B981",
        darker: "#F6F8FA",
        teal: "#06B6D4",

        // Generic theme colors
        theme: {
          bg: {
            primary: 'var(--theme-bg-primary)',
            secondary: 'var(--theme-bg-secondary)',
            sidebar: 'var(--theme-bg-sidebar)',
            container: 'var(--theme-bg-container)',
            chat: 'var(--theme-bg-chat)',
            "chat-input": 'var(--theme-bg-chat-input)',
            "popup-menu": 'var(--theme-popup-menu-bg)',
          },
          text: {
            primary: 'var(--theme-text-primary)',
            secondary: 'var(--theme-text-secondary)',
            placeholder: 'var(--theme-placeholder)',
          },
          sidebar: {
            item: {
              default: 'var(--theme-sidebar-item-default)',
              selected: 'var(--theme-sidebar-item-selected)',
              hover: 'var(--theme-sidebar-item-hover)',
            },
            subitem: {
              default: 'var(--theme-sidebar-subitem-default)',
              selected: 'var(--theme-sidebar-subitem-selected)',
              hover: 'var(--theme-sidebar-subitem-hover)',
            },
            footer: {
              icon: 'var(--theme-sidebar-footer-icon)',
              'icon-hover': 'var(--theme-sidebar-footer-icon-hover)',
            },
            border: 'var(--theme-sidebar-border)',
          },
          "chat-input": {
            border: 'var(--theme-chat-input-border)',
          },
          "action-menu": {
            bg: 'var(--theme-action-menu-bg)',
            "item-hover": 'var(--theme-action-menu-item-hover)',
          },
          settings: {
            input: {
              bg: 'var(--theme-settings-input-bg)',
              active: 'var(--theme-settings-input-active)',
              placeholder: 'var(--theme-settings-input-placeholder)',
              text: 'var(--theme-settings-input-text)',
            }
          },
          modal: {
            border: 'var(--theme-modal-border)',
          },
          "file-picker": {
            hover: 'var(--theme-file-picker-hover)',
          },
          attachment: {
            bg: 'var(--theme-attachment-bg)',
            'error-bg': 'var(--theme-attachment-error-bg)',
            'success-bg': 'var(--theme-attachment-success-bg)',
            text: 'var(--theme-attachment-text)',
            'text-secondary': 'var(--theme-attachment-text-secondary)',
            'icon': 'var(--theme-attachment-icon)',
            'icon-spinner': 'var(--theme-attachment-icon-spinner)',
            'icon-spinner-bg': 'var(--theme-attachment-icon-spinner-bg)',
          },
          home: {
            text: 'var(--theme-home-text)',
            "text-secondary": 'var(--theme-home-text-secondary)',
            "bg-card": 'var(--theme-home-bg-card)',
            "bg-button": 'var(--theme-home-bg-button)',
            border: 'var(--theme-home-border)',
            "button-primary": 'var(--theme-home-button-primary)',
            "button-primary-hover": 'var(--theme-home-button-primary-hover)',
            "button-secondary": 'var(--theme-home-button-secondary)',
            "button-secondary-hover": 'var(--theme-home-button-secondary-hover)',
            "button-secondary-text": 'var(--theme-home-button-secondary-text)',
            "button-secondary-hover-text": 'var(--theme-home-button-secondary-hover-text)',
            "button-secondary-border": 'var(--theme-home-button-secondary-border)',
            "button-secondary-border-hover": 'var(--theme-home-button-secondary-border-hover)',
            "update-card-bg": 'var(--theme-home-update-card-bg)',
            "update-card-hover": 'var(--theme-home-update-card-hover)',
            "update-source": 'var(--theme-home-update-source)',
          },
          checklist: {
            "item-bg": 'var(--theme-checklist-item-bg)',
            "item-bg-hover": 'var(--theme-checklist-item-bg-hover)',
            "item-text": 'var(--theme-checklist-item-text)',
            "item-completed-bg": 'var(--theme-checklist-item-completed-bg)',
            "item-completed-text": 'var(--theme-checklist-item-completed-text)',
            "item-hover": 'var(--theme-checklist-item-hover)',
            "checkbox-border": 'var(--theme-checklist-checkbox-border)',
            "checkbox-fill": 'var(--theme-checklist-checkbox-fill)',
            "checkbox-text": 'var(--theme-checklist-checkbox-text)',
            "button-border": 'var(--theme-checklist-button-border)',
            "button-text": 'var(--theme-checklist-button-text)',
            "button-hover-bg": 'var(--theme-checklist-button-hover-bg)',
            "button-hover-border": 'var(--theme-checklist-button-hover-border)',
          },
          button: {
            text: 'var(--theme-button-text)',
            'code-hover-text': 'var(--theme-button-code-hover-text)',
            'code-hover-bg': 'var(--theme-button-code-hover-bg)',
            'disable-hover-text': 'var(--theme-button-disable-hover-text)',
            'disable-hover-bg': 'var(--theme-button-disable-hover-bg)',
            'delete-hover-text': 'var(--theme-button-delete-hover-text)',
            'delete-hover-bg': 'var(--theme-button-delete-hover-bg)',
          },
        },
      },
      backgroundImage: {
        "preference-gradient":
          "linear-gradient(180deg, #5A5C63 0%, rgba(90, 92, 99, 0.28) 100%);",
        "chat-msg-user-gradient":
          "linear-gradient(180deg, #3D4147 0%, #2C2F35 100%);",
        "selected-preference-gradient":
          "linear-gradient(180deg, #313236 0%, rgba(63.40, 64.90, 70.13, 0) 100%);",
        "main-gradient": "linear-gradient(180deg, #3D4147 0%, #2C2F35 100%)",
        "modal-gradient": "linear-gradient(180deg, #3D4147 0%, #2C2F35 100%)",
        "sidebar-gradient": "linear-gradient(90deg, #5B616A 0%, #3F434B 100%)",
        "login-gradient": "linear-gradient(180deg, #3D4147 0%, #2C2F35 100%)",
        "menu-item-gradient":
          "linear-gradient(90deg, #3D4147 0%, #2C2F35 100%)",
        "menu-item-selected-gradient":
          "linear-gradient(90deg, #5B616A 0%, #3F434B 100%)",
        "workspace-item-gradient":
          "linear-gradient(90deg, #3D4147 0%, #2C2F35 100%)",
        "workspace-item-selected-gradient":
          "linear-gradient(90deg, #5B616A 0%, #3F434B 100%)",
        "switch-selected": "linear-gradient(146deg, #5B616A 0%, #3F434B 100%)"
      },
      fontFamily: {
        sans: [
          "plus-jakarta-sans",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          '"Helvetica Neue"',
          "Arial",
          '"Noto Sans"',
          "sans-serif",
          '"Apple Color Emoji"',
          '"Segoe UI Emoji"',
          '"Segoe UI Symbol"',
          '"Noto Color Emoji"'
        ]
      },
      animation: {
        sweep: "sweep 0.5s ease-in-out",
        "pulse-glow": "pulse-glow 1.5s infinite",
        'fade-in': 'fade-in 0.3s ease-out',
        'slide-up': 'slide-up 0.4s ease-out forwards',
        'bounce-subtle': 'bounce-subtle 2s ease-in-out infinite',
        'float': 'float 3s ease-in-out infinite',
        'glow': 'glow 2s ease-in-out infinite',
        'shimmer': 'shimmer 2s ease-in-out infinite',
        'scale-in': 'scale-in 0.2s ease-out',
        'slide-in-right': 'slide-in-right 0.3s ease-out',
        'slide-in-left': 'slide-in-left 0.3s ease-out',
        'bounce-in': 'bounce-in 0.5s ease-out',
        'gradient-flow': 'gradient-flow 3s ease-in-out infinite'
      },
      keyframes: {
        sweep: {
          "0%": { transform: "scaleX(0)", transformOrigin: "bottom left" },
          "100%": { transform: "scaleX(1)", transformOrigin: "bottom left" }
        },
        fadeIn: {
          "0%": { opacity: 0 },
          "100%": { opacity: 1 }
        },
        fadeOut: {
          "0%": { opacity: 1 },
          "100%": { opacity: 0 }
        },
        "pulse-glow": {
          "0%": {
            opacity: 1,
            transform: "scale(1)",
            boxShadow: "0 0 0 rgba(255, 255, 255, 0.0)",
            backgroundColor: "rgba(255, 255, 255, 0.0)"
          },
          "50%": {
            opacity: 1,
            transform: "scale(1.1)",
            boxShadow: "0 0 15px rgba(255, 255, 255, 0.2)",
            backgroundColor: "rgba(255, 255, 255, 0.1)"
          },
          "100%": {
            opacity: 1,
            transform: "scale(1)",
            boxShadow: "0 0 0 rgba(255, 255, 255, 0.0)",
            backgroundColor: "rgba(255, 255, 255, 0.0)"
          }
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' }
        },
        'slide-up': {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' }
        },
        'bounce-subtle': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-2px)' }
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' }
        },
        'glow': {
          '0%, 100%': { opacity: '1', filter: 'brightness(1)' },
          '50%': { opacity: '0.8', filter: 'brightness(1.2)' }
        },
        'shimmer': {
          '0%': { backgroundPosition: '-1000px 0' },
          '100%': { backgroundPosition: '1000px 0' }
        },
        'scale-in': {
          '0%': { transform: 'scale(0.9)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' }
        },
        'slide-in-right': {
          '0%': { transform: 'translateX(20px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' }
        },
        'slide-in-left': {
          '0%': { transform: 'translateX(-20px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' }
        },
        'bounce-in': {
          '0%': { transform: 'scale(0.3)', opacity: '0' },
          '50%': { transform: 'scale(1.05)' },
          '70%': { transform: 'scale(0.9)' },
          '100%': { transform: 'scale(1)', opacity: '1' }
        },
        'gradient-flow': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' }
        }
      }
    }
  },
  variants: {
    extend: {
      backgroundColor: ['light'],
      textColor: ['light'],
    }
  },
  // Required for rechart styles to show since they can be rendered dynamically and will be tree-shaken if not safe-listed.
  safelist: [
    {
      pattern:
        /^(bg-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
      variants: ["hover", "ui-selected"]
    },
    {
      pattern:
        /^(text-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
      variants: ["hover", "ui-selected"]
    },
    {
      pattern:
        /^(border-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
      variants: ["hover", "ui-selected"]
    },
    {
      pattern:
        /^(ring-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/
    },
    {
      pattern:
        /^(stroke-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/
    },
    {
      pattern:
        /^(fill-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/
    }
  ],
  plugins: [
    function ({ addVariant }) {
      addVariant('light', '.light &') // Add the `light:` variant
    },
  ]
}
