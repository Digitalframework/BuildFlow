import type { ThemeConfig } from 'antd'

export const theme: ThemeConfig = {
  token: {
    colorPrimary: '#00704a',
    colorInfo: '#00704a',
    colorLink: '#00704a',
    colorText: '#1b2227',
    colorTextSecondary: '#4d575e',
    colorBorder: '#b9bfc2',
    borderRadius: 2,
    controlHeight: 44,
    fontSize: 16,
    fontFamily: "'Geologica Variable', 'Segoe UI', sans-serif",
  },
  components: {
    Button: { fontWeight: 500, primaryShadow: 'none', defaultShadow: 'none' },
    Segmented: { itemSelectedBg: '#1b2227', itemSelectedColor: '#ffffff', trackBg: '#e6e4e5', trackPadding: 3 },
  },
}
