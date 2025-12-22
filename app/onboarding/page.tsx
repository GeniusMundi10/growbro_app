"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import AnimatedLogoSprout from "@/components/AnimatedLogoSprout";
import { triggerVectorstoreCreation } from '@/lib/vectorstore';

export default function OnboardingPage() {
    const router = useRouter();
    const supabase = createClientComponentClient();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [user, setUser] = useState<any>(null);
    const [form, setForm] = useState({
        company: "",
        website: "",
        phone: "",
    });

    useEffect(() => {
        const checkAuth = async () => {
            const { data: { session } } = await supabase.auth.getSession();

            if (!session?.user) {
                router.replace('/login');
                return;
            }

            setUser(session.user);

            // Pre-fill from user metadata if available
            const meta = session.user.user_metadata || {};
            setForm(prev => ({
                ...prev,
                company: meta.company || '',
                phone: meta.phone || '',
            }));

            // Check if user already has business_info
            const { data: bizInfo } = await supabase
                .from('business_info')
                .select('id')
                .eq('user_id', session.user.id)
                .limit(1);

            if (bizInfo && bizInfo.length > 0) {
                // Already onboarded, redirect to dashboard
                router.replace(`/dashboard/info?aiId=${bizInfo[0].id}`);
                return;
            }

            setLoading(false);
        };

        checkAuth();
    }, [supabase, router]);

    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
        const { name, value } = e.target;
        setForm(f => ({ ...f, [name]: value }));
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError("");

        if (!form.website) {
            setError("Please enter your website URL to train your AI assistant.");
            return;
        }

        // Validate URL format
        try {
            new URL(form.website);
        } catch {
            setError("Please enter a valid website URL (e.g., https://example.com)");
            return;
        }

        setSaving(true);

        try {
            const userMeta = user?.user_metadata || {};
            const userName = userMeta.full_name || userMeta.name || user?.email?.split('@')[0] || 'User';

            // Create business_info record
            const businessInfoPayload = {
                user_id: user.id,
                ai_name: userName + "'s AI",
                company_name: form.company || "",
                website: form.website,
                email: user.email,
                calendar_link: null,
                phone_number: form.phone || "",
                agent_type: "information-education",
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

            const { data: insertedRow, error: insertError } = await supabase
                .from('business_info')
                .insert([businessInfoPayload])
                .select()
                .single();

            if (insertError) {
                console.error('[ONBOARDING] Business info creation failed:', insertError);
                setError('Failed to create your AI profile: ' + insertError.message);
                setSaving(false);
                return;
            }

            console.log('[ONBOARDING] Business info created:', insertedRow);

            // Update user profile with company and website
            const { error: updateError } = await supabase
                .from('users')
                .update({
                    company: form.company || '',
                    phone: form.phone || '',
                    website: form.website,
                })
                .eq('id', user.id);

            if (updateError) {
                console.warn('[ONBOARDING] User update warning:', updateError);
            }

            // Trigger vectorstore creation
            if (insertedRow?.id) {
                console.log('[ONBOARDING] Triggering vectorstore creation...');
                triggerVectorstoreCreation(insertedRow.id, insertedRow.session_cookie).then(res => {
                    console.log('[ONBOARDING] Vectorstore creation result:', res);
                });
            }

            // Redirect to dashboard
            router.replace(`/dashboard/info?aiId=${insertedRow.id}`);

        } catch (err: any) {
            console.error('[ONBOARDING] Unexpected error:', err);
            setError('An unexpected error occurred. Please try again.');
            setSaving(false);
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-400 via-green-600 to-green-900">
                <Card className="w-full max-w-md shadow-xl rounded-2xl border-0 bg-white/90">
                    <CardContent className="p-8 flex justify-center items-center">
                        <div className="text-center">
                            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-green-700 mx-auto mb-4"></div>
                            <p>Loading...</p>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-400 via-green-600 to-green-900">
            <Card className="w-full max-w-lg shadow-2xl rounded-2xl border-0 bg-white/90">
                <CardContent className="p-8">
                    <div className="mb-8 text-center">
                        <div className="flex flex-col items-center mb-2">
                            <AnimatedLogoSprout size={56} />
                            <div className="font-bold text-xl text-green-800 tracking-tight mt-2">growbro.ai</div>
                        </div>
                        <h1 className="text-2xl font-bold text-green-700">Almost There! 🎉</h1>
                        <p className="text-green-600 mt-2">
                            Welcome{user?.user_metadata?.full_name ? `, ${user.user_metadata.full_name.split(' ')[0]}` : ''}! Let's set up your AI assistant.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div>
                            <Label htmlFor="company">Company Name <span className="text-gray-400">(optional)</span></Label>
                            <Input
                                id="company"
                                name="company"
                                value={form.company}
                                onChange={handleChange}
                                placeholder="Your company name"
                                className="mt-1"
                            />
                        </div>

                        <div>
                            <Label htmlFor="website">Website URL <span className="text-red-500">*</span></Label>
                            <Input
                                id="website"
                                name="website"
                                type="url"
                                required
                                value={form.website}
                                onChange={handleChange}
                                placeholder="https://yourwebsite.com"
                                className="mt-1"
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                We'll use this to train your AI assistant with your business information.
                            </p>
                        </div>

                        <div>
                            <Label htmlFor="phone">Phone Number <span className="text-gray-400">(optional)</span></Label>
                            <Input
                                id="phone"
                                name="phone"
                                type="tel"
                                value={form.phone}
                                onChange={handleChange}
                                placeholder="Your business phone"
                                className="mt-1"
                            />
                        </div>

                        {error && (
                            <Alert variant="destructive">
                                <AlertDescription>{error}</AlertDescription>
                            </Alert>
                        )}

                        <Button
                            type="submit"
                            className="w-full bg-green-700 hover:bg-green-800 text-white font-semibold"
                            disabled={saving}
                        >
                            {saving ? "Creating your AI..." : "Create My AI Assistant 🚀"}
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
