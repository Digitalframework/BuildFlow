import { ConfigProvider } from 'antd'
import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geologica/wght.css'
import './index.css'
import App from './App'
import { theme } from './theme'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider theme={theme}>
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </ConfigProvider>
  </StrictMode>,
)
