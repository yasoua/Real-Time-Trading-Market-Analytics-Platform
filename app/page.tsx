"use client"

import { useState, useEffect } from "react"
import apiClient from "@/frontend/src/api/client"

export default function HomePage() {
  const [status, setStatus] = useState<{ status: string; environment: string } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchHealth = async () => {
      try {
        const data = await apiClient.get("/api/health")
        setStatus(data)
      } catch (error) {
        console.error("Failed to fetch health status:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchHealth()
  }, [])

  return (
    <main className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">TradePro Trading Platform</h1>
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">System Status</h2>
          {loading ? (
            <p className="text-gray-500">Loading...</p>
          ) : status ? (
            <div className="space-y-2 text-sm">
              <p>
                <span className="font-medium">Status:</span> {status.status}
              </p>
              <p>
                <span className="font-medium">Environment:</span> {status.environment}
              </p>
            </div>
          ) : (
            <p className="text-red-500">Unable to connect to API</p>
          )}
        </div>
      </div>
    </main>
  )
}
