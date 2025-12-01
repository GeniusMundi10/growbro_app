"use client"

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Check, X } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { useUser } from "@/context/UserContext"

interface PricingPlansProps {
  onClose?: () => void
}


export default function PricingPlans({ onClose }: PricingPlansProps) {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly")
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const { user, loading: userLoading } = useUser();

  // Get user's current plan to determine which plans to disable
  const currentPlan = user?.plan?.toLowerCase() || 'free';

  // Helper function to determine if a plan should be disabled
  const isPlanDisabled = (planName: string, userPlan: string): boolean => {
    const planRanking = {
      'free': 0,
      'starter': 1,
      'basic': 2,
      'pro': 3,
      'growth': 4,
      'advanced': 5
    };

    return planRanking[planName as keyof typeof planRanking] <= planRanking[userPlan as keyof typeof planRanking];
  };

  // Set payment status from URL on mount
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const status = params.get('payment');
      if (status === 'success') setPaymentStatus('Payment successful! Thank you for your purchase.');
      else if (status === 'failure') setPaymentStatus('Payment failed. Please try again or contact support.');
    }
  }, []);

  const plans = [
    {
      name: "Growth",
      description: "One powerful plan to scale conversations, close more deals, and automate growth.",
      price: billingCycle === "monthly" ? "$24" : "$15",  // Monthly: $24, Annual: $15/mo (billed $181/yr)
      features: [
        "Real-Time Dashboard - Monitor all metrics at a glance",
        "Built-in CRM with Lead Management - Track and nurture every lead",
        "Live Chat Inbox + Bulk Messaging - Engage customers at scale",
        "Auto-Responders, Chatbots & WhatsApp Forms - Automate conversations",
        "Appointments Booking - Schedule meetings effortlessly",
        "Send Button, List, Media & Carousel Messages - Rich messaging options",
        "Unlimited Contacts & Tags - No limits on growth",
        "Unlimited Team Members - Collaborate without restrictions",
        "Template & Catalogue Management - Organize your content",
        "Drag-and-Drop Chatbot Builder - Create bots in minutes",
        "200+ Integrations - Google Sheets, Hubspot, Calendar, Website Forms & more",
        "FREE Account Setup - We'll get you started",
      ],
      popular: true,
    },
  ]

  return (
    <div className="min-h-[80vh] w-full bg-gradient-to-b from-slate-50 to-white py-12 px-4 sm:px-6 lg:px-8 font-sans">
      {paymentStatus && (
        <div className={`max-w-md mx-auto mb-8 p-4 rounded-lg text-center font-medium shadow-sm ${paymentStatus.includes('successful')
            ? 'bg-green-50 text-green-700 border border-green-200'
            : 'bg-red-50 text-red-700 border border-red-200'
          }`}>
          {paymentStatus}
        </div>
      )}

      <div className="max-w-4xl mx-auto text-center mb-12">
        <h2 className="text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight mb-4">
          Simple, Transparent Pricing
        </h2>
        <p className="text-xl text-slate-600 max-w-2xl mx-auto">
          Everything you need to scale your business with AI agents.
        </p>

        {onClose && (
          <Button variant="ghost" size="icon" className="absolute top-4 right-4" onClick={onClose}>
            <X className="h-6 w-6" />
          </Button>
        )}
      </div>

      <div className="flex justify-center mb-12">
        <div className="bg-slate-100 p-1 rounded-full inline-flex items-center relative">
          <button
            onClick={() => setBillingCycle("monthly")}
            className={`px-6 py-2 rounded-full text-sm font-semibold transition-all duration-200 ${billingCycle === "monthly"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-900"
              }`}
          >
            Monthly
          </button>
          <button
            onClick={() => setBillingCycle("yearly")}
            className={`px-6 py-2 rounded-full text-sm font-semibold transition-all duration-200 flex items-center gap-2 ${billingCycle === "yearly"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-900"
              }`}
          >
            Yearly
            <span className="bg-green-100 text-green-700 text-xs px-2 py-0.5 rounded-full font-bold">
              Save 37%
            </span>
          </button>
        </div>
      </div>

      <div className="max-w-lg mx-auto">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className="relative bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transition-transform duration-300 hover:scale-[1.02]"
          >
            <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-emerald-500 to-teal-500" />

            <div className="p-8 sm:p-10">
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h3 className="text-2xl font-bold text-slate-900 mb-2">{plan.name}</h3>
                  <p className="text-slate-500 leading-relaxed">{plan.description}</p>
                </div>
                {plan.popular && (
                  <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1 rounded-full border border-emerald-100 uppercase tracking-wide">
                    Most Popular
                  </span>
                )}
              </div>

              <div className="flex items-baseline mb-8">
                <span className="text-5xl font-extrabold text-slate-900 tracking-tight">
                  {plan.price}
                </span>
                <span className="text-slate-500 text-lg ml-2 font-medium">/month</span>
              </div>

              {billingCycle === "yearly" && (
                <div className="mb-8 p-3 bg-emerald-50/50 rounded-lg border border-emerald-100 text-center">
                  <p className="text-sm text-emerald-800 font-medium">
                    Billed <span className="font-bold">$180/year</span> (Save $108)
                  </p>
                </div>
              )}

              <div className="space-y-4 mb-10">
                {plan.features.map((feature, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center mt-0.5">
                      <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3]" />
                    </div>
                    <span className="text-slate-600 text-[15px] leading-relaxed">{feature}</span>
                  </div>
                ))}
              </div>

              <Button
                className={`w-full h-14 text-lg font-bold rounded-xl shadow-lg shadow-emerald-500/20 transition-all duration-200 ${plan.popular
                    ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white border-0"
                    : "bg-slate-900 hover:bg-slate-800 text-white"
                  }`}
                disabled={loadingPlan === plan.name || userLoading || isPlanDisabled(plan.name.toLowerCase(), currentPlan)}
                onClick={async () => {
                  setError(null);
                  if (!user || userLoading) {
                    setError("Please log in to subscribe.");
                    return;
                  }
                  if (!(user as any).phone) {
                    setError("Please add your phone number in your profile before subscribing.");
                    return;
                  }
                  setLoadingPlan(plan.name);
                  try {
                    // Growth Plan pricing in INR
                    let amount = 0;
                    if (billingCycle === "monthly") {
                      amount = 2000; // ₹2,000 per month
                    } else {
                      amount = 15000; // ₹15,000 per year (37.5% discount)
                    }
                    // 2. Create Razorpay order
                    const res = await fetch("/api/payments/razorpay", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        user_id: user.id,
                        plan_id: plan.name.toLowerCase(),
                        amount,
                        currency: "INR",
                        billing_cycle: billingCycle,
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok || !data.order) throw new Error(data.error || "Failed to create payment order");
                    // 2. Load Razorpay script if not present
                    if (!document.getElementById("razorpay-sdk")) {
                      const script = document.createElement("script");
                      script.id = "razorpay-sdk";
                      script.src = "https://checkout.razorpay.com/v1/checkout.js";
                      document.body.appendChild(script);
                      await new Promise((resolve) => {
                        script.onload = resolve;
                      });
                    }
                    // 3. Trigger Razorpay checkout
                    const options = {
                      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "rzp_live_eIZIu8DDRCbETJ", // fallback for local dev
                      amount: data.order.amount,
                      currency: data.order.currency,
                      name: "Growbro.ai CRM",
                      description: plan.description,
                      order_id: data.order.id,
                      handler: async function (response: any) {
                        // 4. Verify payment
                        const verifyRes = await fetch("/api/payments/razorpay", {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature,
                            user_id: user.id,
                            plan_id: plan.name.toLowerCase(),
                            amount,
                            currency: "INR",
                            billing_cycle: billingCycle,
                          }),
                        });
                        const verifyData = await verifyRes.json();
                        if (verifyData.success) {
                          setPaymentStatus("Payment successful! Thank you for your purchase.");
                        } else {
                          setPaymentStatus("Payment failed. " + (verifyData.error || "Please try again or contact support."));
                        }
                      },
                      prefill: {
                        name: user.name || "User",
                        email: user.email,
                        contact: (user as any).phone,
                      },
                      theme: { color: "#059669" },
                    };
                    // @ts-ignore
                    const rzp = new window.Razorpay(options);
                    rzp.open();
                  } catch (err: any) {
                    setError(err.message || "Payment initiation failed");
                  } finally {
                    setLoadingPlan(null);
                  }
                }}
              >
                {loadingPlan === plan.name ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Processing...
                  </span>
                ) : isPlanDisabled(plan.name.toLowerCase(), currentPlan) ? (
                  "Current Plan"
                ) : (
                  "Get Started Now"
                )}
              </Button>

              <p className="text-center text-xs text-slate-400 mt-4 font-medium">
                14-day money-back guarantee • Cancel anytime
              </p>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="max-w-md mx-auto mt-6 p-4 bg-red-50 border border-red-100 rounded-lg text-red-600 text-center text-sm font-medium">
          {error}
        </div>
      )}

      <div className="max-w-4xl mx-auto mt-16 text-center border-t border-slate-100 pt-12">
        <h3 className="text-lg font-semibold text-slate-900 mb-8">Trusted by forward-thinking companies</h3>
        <div className="flex justify-center gap-8 opacity-40 grayscale">
          {/* Placeholders for logos if needed, or just remove if not available */}
          <div className="h-8 w-24 bg-slate-200 rounded"></div>
          <div className="h-8 w-24 bg-slate-200 rounded"></div>
          <div className="h-8 w-24 bg-slate-200 rounded"></div>
          <div className="h-8 w-24 bg-slate-200 rounded"></div>
        </div>
      </div>
    </div>
  )
}
