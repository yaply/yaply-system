"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { useTheme } from "../context/ThemeContext"

interface YaplyProps extends React.SVGProps<SVGSVGElement> {
  className?: string
}

export function Yaply({ className, ...props }: YaplyProps) {
  const [mounted, setMounted] = useState(false)
  const { theme } = useTheme()

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  const adjustedViewBox = "360.41 0 1218.28 400" // Or rounded: "360 0 1219 400"

  if (!mounted) {
    return (
      <svg viewBox={adjustedViewBox} xmlns="http://www.w3.org/2000/svg" className={`${className} ${theme === 'dark' ? 'text-white' : 'text-black'}`} {...props}>
        <path
          fill="currentColor"
          d="M453.61,1779.6l-93.2-228.07h61.4l62.5,158.99,60.31-158.99h61.4l-140.35,342.11h-59.21l47.15-114.04Z"
          transform="translate(0, -1450)"
        />
        <path
          fill="currentColor"
          d="M618.1,1665.56c0-92.05,111.61-160.48,202.69-91.21,27.54,20.95,42.93,54.22,42.93,88.82v116.42h-60.31v-19.74c-14.25,15.35-39.47,25.22-67.98,25.22-69.08,0-117.33-48.25-117.33-119.52ZM795.6,1633.58c-4.69-11.24-13.84-20.17-25.17-24.63-57.88-22.79-106.48,23.74-86.27,83.76,5.01,14.88,16.92,26.56,31.89,31.31,60.63,19.23,103.38-33.38,79.55-90.44Z"
          transform="translate(0, -1450)"
        />
        <path
          fill="currentColor"
          d="M922.95,1665.56c0-92.06,111.62-160.49,202.72-91.19,13.89,10.57,25.09,24.49,32.04,40.51,37.52,86.43-27.87,170.2-108.66,170.2-23.02,0-44.96-5.48-64.69-19.74v128.29h-61.4v-228.07ZM1100.46,1633.57c-4.69-11.23-13.83-20.15-25.15-24.61-57.89-22.8-106.5,23.74-86.28,83.77,5.01,14.87,16.91,26.54,31.87,31.29,60.64,19.24,103.4-33.38,79.56-90.44Z"
          transform="translate(0, -1450)"
        />
        <path fill="currentColor" d="M1230,1437.29h61.4v342.31h-61.4v-342.31Z" transform="translate(0, -1450)" />
        <path
          fill="currentColor"
          d="M1426.28,1779.6l-93.2-228.07s0,0,0,0h61.4s0,0,0,0l62.5,158.99s0,0,0,0l60.31-158.99s0,0,0,0h61.4s0,0,0,0l-140.35,342.11s0,0,0,0h-59.21s0,0,0,0l47.15-114.03s0,0,0,0Z"
          transform="translate(0, -1450)"
        />
      </svg>
    )
  }


  return (
    <svg viewBox={adjustedViewBox} xmlns="http://www.w3.org/2000/svg" className={`${className} ${theme === 'dark' ? 'text-white' : 'text-black'}`} {...props}>
      <path
        fill="currentColor"
        d="M453.61,1779.6l-93.2-228.07h61.4l62.5,158.99,60.31-158.99h61.4l-140.35,342.11h-59.21l47.15-114.04Z"
        transform="translate(0, -1450)"
      />
      <path
        fill="currentColor"
        d="M618.1,1665.56c0-92.05,111.61-160.48,202.69-91.21,27.54,20.95,42.93,54.22,42.93,88.82v116.42h-60.31v-19.74c-14.25,15.35-39.47,25.22-67.98,25.22-69.08,0-117.33-48.25-117.33-119.52ZM795.6,1633.58c-4.69-11.24-13.84-20.17-25.17-24.63-57.88-22.79-106.48,23.74-86.27,83.76,5.01,14.88,16.92,26.56,31.89,31.31,60.63,19.23,103.38-33.38,79.55-90.44Z"
        transform="translate(0, -1450)"
      />
      <path
        fill="currentColor"
        d="M922.95,1665.56c0-92.06,111.62-160.49,202.72-91.19,13.89,10.57,25.09,24.49,32.04,40.51,37.52,86.43-27.87,170.2-108.66,170.2-23.02,0-44.96-5.48-64.69-19.74v128.29h-61.4v-228.07ZM1100.46,1633.57c-4.69-11.23-13.83-20.15-25.15-24.61-57.89-22.8-106.5,23.74-86.28,83.77,5.01,14.87,16.91,26.54,31.87,31.29,60.64,19.24,103.4-33.38,79.56-90.44Z"
        transform="translate(0, -1450)"
      />
      <path fill="currentColor" d="M1230,1437.29h61.4v342.31h-61.4v-342.31Z" transform="translate(0, -1450)" />
      <path
        fill="currentColor"
        d="M1426.28,1779.6l-93.2-228.07s0,0,0,0h61.4s0,0,0,0l62.5,158.99s0,0,0,0l60.31-158.99s0,0,0,0h61.4s0,0,0,0l-140.35,342.11s0,0,0,0h-59.21s0,0,0,0l47.15-114.03s0,0,0,0Z"
        transform="translate(0, -1450)"
      />
    </svg>
  )
}