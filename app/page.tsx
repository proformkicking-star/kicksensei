'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'

export default function Root() {
  const router = useRouter()
  useEffect(() => {
    const sb = createClient()
    sb.auth.getSession().then(({ data }) => {
      if (data.session) router.push('/home')
      else router.push('/login')
    })
  }, [router])
  return <div className="loading-center"><div className="spinner"></div></div>
}
