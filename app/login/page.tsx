"use client";
import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase, onAuthStateChange } from '@/lib/auth';
import { triggerVectorstoreCreation } from '@/lib/vectorstore';
import AnimatedLogoSprout from "@/components/AnimatedLogoSprout";

// Separate component to use searchParams within Suspense boundary
function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectedFrom") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true); // Start with loading true

  // Check session and set up auth state listener
  useEffect(() => {
    // Initial session check
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data: aiRows } = await supabase
          .from('business_info')
          .select('id')
          .eq('user_id', session.user.id)
          .order('created_at', { ascending: false })
          .limit(1);
        if (aiRows && aiRows.length > 0) {
          router.replace(`/dashboard/info?aiId=${aiRows[0].id}`);
        } else {
          router.replace('/dashboard');
        }
        return;
      }
      setLoading(false); // Set loading to false after initial check
    };

    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        (async () => {
          const { data: aiRows } = await supabase
            .from('business_info')
            .select('id')
            .eq('user_id', session.user.id)
            .order('created_at', { ascending: false })
            .limit(1);
          if (aiRows && aiRows.length > 0) {
            router.replace(`/dashboard/info?aiId=${aiRows[0].id}`);
          } else {
            router.replace('/dashboard');
          }
        })();
      }
    });

    checkSession();

    // Cleanup subscription
    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      if (data?.session) {
        const userId = data.session.user.id;
        const userEmail = data.session.user.email;
        const userMeta = data.session.user.user_metadata || {};
        console.log('[LOGIN] Session user:', { userId, userEmail, userMeta });
        // 1. Check if user already exists in public.users
        const { data: userRow, error: userError } = await supabase
          .from('users')
          .select('id')
          .eq('id', userId)
          .single();
        console.log('[LOGIN] userRow:', userRow, 'userError:', userError);
        if ((!userRow && !userError) || (userError && userError.code === 'PGRST116')) { // PGRST116: No rows found
          console.log('[LOGIN] No user row found, attempting insert...');
          // Insert user profile
          const insertPayload = {
            id: userId,
            name: userMeta.first_name || userMeta.full_name || userEmail?.split('@')[0] || 'User',
            email: userEmail,
            avatar_url: userMeta.avatar_url || null,
            plan: 'free',
            billing_info: null,
            email_verified: true,
            company: userMeta.company || '',
            phone: userMeta.phone || '',
            website: userMeta.website || '',
          };
          console.log('[LOGIN] Insert payload for users:', insertPayload);
          const { error: insertError } = await supabase.from('users').insert([insertPayload]);
          if (insertError) {
            console.error('[LOGIN] Profile creation failed:', insertError);
            setLoading(false);
            setError('Profile creation failed: ' + insertError.message);
            return;
          }
          console.log('[LOGIN] User profile insert successful.');
          // Insert default business_info
          const aiName = userMeta.full_name || (userEmail?.split('@')[0] + "'s AI");
          // Use pendingBusinessInfo from localStorage if available
          let businessInfoPayload = {
            user_id: userId,
            ai_name: userMeta.first_name || userEmail.split('@')[0] + "'s AI",
            company_name: userMeta.company || "",
            website: userMeta.website || "",
            email: userEmail,
            calendar_link: null,
            phone_number: userMeta.phone || "",
            agent_type: "information-education",
            branding: null,
            heading_title_color: '#FFFFFF',
            heading_background_color: '#4285F4',
            ai_message_color: '#000000',
            ai_message_background_color: '#F1F1F1',
            user_message_color: '#FFFFFF',
            user_message_background_color: '#4285F4',
            widget_color: '#4285F4',
            send_button_color: '#4285F4',
            start_minimized: false,
            vectorstore_ready: false,
          };
          if (typeof window !== 'undefined') {
            const pending = localStorage.getItem('pendingBusinessInfo');
            if (pending) {
              try {
                const parsed = JSON.parse(pending);
                // Map company to company_name if present
                if (parsed.company) {
                  parsed.company_name = parsed.company;
                  delete parsed.company;
                }
                // Only allow keys that exist in business_info schema
                const allowedKeys = [
                  "user_id", "ai_name", "company_name", "website", "email", "calendar_link",
                  "phone_number", "agent_type", "branding", "heading_title_color", "heading_background_color",
                  "ai_message_color", "ai_message_background_color", "user_message_color",
                  "user_message_background_color", "widget_color", "send_button_color",
                  "start_minimized", "vectorstore_ready"
                ];
                Object.keys(parsed).forEach(key => {
                  if (!allowedKeys.includes(key)) {
                    delete parsed[key];
                  }
                });
                businessInfoPayload = {
                  ...businessInfoPayload,
                  ...parsed,
                };
                localStorage.removeItem('pendingBusinessInfo');
              } catch (e) {
                console.warn('Could not parse pendingBusinessInfo:', e);
              }
            }
          }
          console.log('[LOGIN] Insert payload for business_info:', businessInfoPayload);
          const { data: insertedRow, error: businessInfoError } = await supabase
            .from('business_info')
            .insert([businessInfoPayload])
            .select()
            .single();
          if (businessInfoError) {
            console.error('[LOGIN] Business info creation failed:', businessInfoError);
            setLoading(false);
            setError('Business info creation failed: ' + businessInfoError.message);
            return;
          }
          console.log('[LOGIN] Business info insert successful.', insertedRow);
          // Trigger vectorstore creation right after business_info insert
          if (insertedRow && insertedRow.id) {
            console.log('[DEBUG] Calling triggerVectorstoreCreation after signup', insertedRow.id, insertedRow.session_cookie);
            triggerVectorstoreCreation(insertedRow.id, insertedRow.session_cookie).then(res => {
              console.log('[DEBUG] triggerVectorstoreCreation result:', res);
            });
          }
        }
        // Continue with dashboard redirect
        const { data: aiRows, error: aiError } = await supabase
          .from('business_info')
          .select('id')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(1);
        console.log('[LOGIN] aiRows:', aiRows, 'aiError:', aiError);
        if (aiRows && aiRows.length > 0) {
          router.replace(`/dashboard/info?aiId=${aiRows[0].id}`);
        } else {
          router.replace('/dashboard');
        }
      } else {
        throw new Error("No session established");
      }
    } catch (err: any) {
      // Only log unexpected errors
      if (err?.message === "Invalid login credentials") {
        setError("Invalid email or password. Please try again.");
      } else if (err?.message === "Email not confirmed") {
        setError("Please confirm your email address before logging in. Check your inbox for a confirmation link.");
      } else {
        // Log unexpected errors
        console.error('Unexpected login error:', err);
        setError("An unexpected error occurred. Please try again later.");
      }
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setLoading(true);
    setError("");

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setError(error.message);
      setLoading(false);
    }
    // If no error, user will be redirected to Google
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-400 via-green-600 to-green-900">
      {/* Mobile-specific styling to match desktop experience */}
      <style jsx global>{`
        /* Mobile-specific overrides to match desktop experience */
        @media (max-width: 767px) {
          /* Force inputs to have white background and dark text on mobile */
          input, select, textarea {
            -webkit-appearance: none;
            -moz-appearance: none;
            appearance: none;
            background-color: #ffffff !important;
            color: #111827 !important; /* text-gray-900 */
            opacity: 1 !important;
          }
          
          /* Fix autofill styling on mobile */
          input:-webkit-autofill,
          input:-webkit-autofill:hover,
          input:-webkit-autofill:focus,
          input:-webkit-autofill:active {
            -webkit-text-fill-color: #111827 !important;
            -webkit-box-shadow: 0 0 0 30px white inset !important;
            transition: background-color 5000s ease-in-out 0s;
          }
          
          /* Fix label color on mobile */
          label, .text-sm, .text-xs {
            color: #111827 !important; /* text-gray-900 */
          }
          
          /* Ensure form labels are visible against the background */
          form label {
            color: #111827 !important; /* text-gray-900 */
            font-weight: 500 !important;
          }
          
          /* Fix card transparency issues on mobile */
          .card, .bg-white, .bg-white\/90 {
            background-color: #ffffff !important;
            backdrop-filter: none !important;
          }
          
          /* Fix login form element styles */
          .form-input, input[type="email"], input[type="password"] {
            background-color: #ffffff !important;
            color: #111827 !important;
            border: 1px solid #d1d5db !important;
          }
        }
      `}</style>
      <Card className="w-full max-w-md shadow-xl rounded-2xl border-0 bg-white/90">
        <CardContent className="p-8">
          <div className="mb-8 text-center">
            <div className="flex flex-col items-center mb-2">
              <AnimatedLogoSprout size={56} />
              <div className="font-bold text-xl text-green-800 tracking-tight mt-2">growbro.ai</div>
            </div>
            <h1 className="text-2xl font-bold text-green-700">Welcome Back!</h1>
            <p className="text-green-500">Login to your AI-powered CRM</p>
          </div>

          {/* Google Sign In Button */}
          <Button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 font-medium mb-4"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            {loading ? "Connecting..." : "Continue with Google"}
          </Button>

          {/* Divider */}
          <div className="relative mb-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white text-gray-500">or login with email</span>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="mt-1" />
            </div>
            {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
            <Button type="submit" className="w-full bg-green-700 hover:bg-green-800 text-white font-semibold" disabled={loading}>{loading ? "Logging in..." : "Login"}</Button>
          </form>
          <div className="text-right mt-2">
            <Link
              href="/forgot-password"
              className="text-green-600 text-sm hover:underline"
              onClick={(e) => {
                console.log('Forgot Password link clicked');
                e.stopPropagation();
              }}
            >
              Forgot Password?
            </Link>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col items-center gap-2 pb-6">
          <span className="text-sm text-gray-600">No account? <Link href="/signup" className="text-green-700 font-semibold hover:underline">Sign up</Link></span>
          <div className="flex items-center gap-2 text-xs text-gray-500 mt-2">
            <a
              href="https://www.growbro.ai/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-gray-700 transition-colors"
            >
              Privacy Policy
            </a>
            <span>•</span>
            <a
              href="https://www.growbro.ai/terms-of-service"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-gray-700 transition-colors"
            >
              Terms of Service
            </a>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}

export default function LoginPage() {

  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-400 via-green-600 to-green-900">
      <Card className="w-full max-w-md shadow-xl rounded-2xl border-0 bg-white/90">
        <CardContent className="p-8 flex justify-center items-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-green-700 mx-auto mb-4"></div>
            <p>Loading...</p>
          </div>
        </CardContent>
      </Card>
    </div>}>
      <LoginContent />
    </Suspense>
  );
}
