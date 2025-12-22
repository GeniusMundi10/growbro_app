import { NextRequest, NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';

export async function GET(request: NextRequest) {
    const requestUrl = new URL(request.url);
    const code = requestUrl.searchParams.get('code');
    const next = requestUrl.searchParams.get('next') || '/onboarding';

    if (code) {
        const supabase = createRouteHandlerClient({ cookies });

        try {
            // Exchange the code for a session
            const { data: { session }, error: sessionError } = await supabase.auth.exchangeCodeForSession(code);

            if (sessionError) {
                console.error('[AUTH CALLBACK] Session exchange error:', sessionError);
                return NextResponse.redirect(`${requestUrl.origin}/login?error=auth_failed`);
            }

            if (!session?.user) {
                console.error('[AUTH CALLBACK] No user in session');
                return NextResponse.redirect(`${requestUrl.origin}/login?error=no_user`);
            }

            const user = session.user;
            const userMeta = user.user_metadata || {};

            console.log('[AUTH CALLBACK] User authenticated:', {
                id: user.id,
                email: user.email,
                provider: user.app_metadata?.provider,
                name: userMeta.full_name || userMeta.name
            });

            // Check if user already exists in public.users
            const { data: existingUser, error: userCheckError } = await supabase
                .from('users')
                .select('id')
                .eq('id', user.id)
                .single();

            if (userCheckError && userCheckError.code !== 'PGRST116') {
                // PGRST116 = no rows found, which is expected for new users
                console.error('[AUTH CALLBACK] Error checking user:', userCheckError);
            }

            // If user doesn't exist, create profile
            if (!existingUser) {
                console.log('[AUTH CALLBACK] Creating new user profile...');

                const insertPayload = {
                    id: user.id,
                    name: userMeta.full_name || userMeta.name || user.email?.split('@')[0] || 'User',
                    email: user.email,
                    avatar_url: userMeta.avatar_url || userMeta.picture || null,
                    plan: 'free',
                    billing_info: null,
                    email_verified: true, // Google users are pre-verified
                    company: '',
                    phone: '',
                    website: '',
                };

                const { error: insertError } = await supabase.from('users').insert([insertPayload]);

                if (insertError) {
                    console.error('[AUTH CALLBACK] Error creating user profile:', insertError);
                    // Don't block - user can still proceed
                } else {
                    console.log('[AUTH CALLBACK] User profile created successfully');
                }

                // New user - redirect to onboarding to collect website
                return NextResponse.redirect(`${requestUrl.origin}/onboarding`);
            }

            // Existing user - check if they have business_info
            const { data: businessInfo, error: bizError } = await supabase
                .from('business_info')
                .select('id')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(1);

            if (bizError) {
                console.error('[AUTH CALLBACK] Error checking business_info:', bizError);
            }

            // If no business_info, redirect to onboarding
            if (!businessInfo || businessInfo.length === 0) {
                return NextResponse.redirect(`${requestUrl.origin}/onboarding`);
            }

            // Existing user with business_info - redirect to dashboard
            return NextResponse.redirect(`${requestUrl.origin}/dashboard/info?aiId=${businessInfo[0].id}`);

        } catch (error) {
            console.error('[AUTH CALLBACK] Unexpected error:', error);
            return NextResponse.redirect(`${requestUrl.origin}/login?error=unexpected`);
        }
    }

    // No code provided - redirect to login
    return NextResponse.redirect(`${requestUrl.origin}/login`);
}
