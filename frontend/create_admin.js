import { createClient } from '@supabase/supabase-js'
import WebSocket from 'ws'

const supabaseUrl = 'https://iorsqpygswcwedzunybj.supabase.co'
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlvcnNxcHlnc3djd2VkenVueWJiIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4Mzc0NjI3OSwiZXhwIjoyMDk5MzIyMjc5fQ.7WlsB9KauRhF6hV4DZepZgEkAHjzZF8p3hfePJwqURQ'

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  },
  realtime: {
    transport: WebSocket
  }
})

async function createOwner() {
  console.log('Creating owner account...')
  
  // 1. Create auth user
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email: 'generalrino@gmail.com',
    password: 'Password123!', // Default password
    email_confirm: true,
    user_metadata: {
      name: 'General Rino'
    }
  })

  if (authError) {
    if (authError.message.includes('already registered')) {
        console.log('User already registered in Auth. Fetching user ID to approve them...')
        
        // We can't fetch easily by email without admin list users, so let's list users and find
        const { data: usersData, error: usersError } = await supabase.auth.admin.listUsers()
        if (usersError) {
            console.error('Failed to list users:', usersError)
            return
        }
        
        const existingUser = usersData.users.find(u => u.email === 'generalrino@gmail.com')
        if (existingUser) {
            await approveUser(existingUser.id)
        }
        return
    } else {
        console.error('Error creating user:', authError)
        return
    }
  }

  console.log('Auth user created successfully:', authData.user.id)
  
  // Wait a second for the trigger to fire
  await new Promise(r => setTimeout(r, 2000))
  
  await approveUser(authData.user.id)
}

async function approveUser(userId) {
  console.log(`Approving user ${userId} and setting as Owner (Level 10)...`)
  
  const { data, error } = await supabase
    .from('employee_profiles')
    .upsert({ 
        id: userId, 
        email: 'generalrino@gmail.com',
        name: 'General Rino',
        is_approved: true,
        level: 10,
        current_exp: 100000,
        total_rvc: 9999999
    })
    
  if (error) {
    console.error('Error approving user:', error)
  } else {
    console.log('Owner account setup complete!')
  }
}

createOwner()
