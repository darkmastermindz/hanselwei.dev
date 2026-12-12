<script setup>
import { ref, computed, onMounted } from 'vue'

const ticketTypes = [
  { id: 'hug', label: 'Send a Hug', emoji: '🤗', color: 'from-pink-400 to-rose-400' },
  { id: 'note', label: 'Leave a Note', emoji: '📝', color: 'from-blue-400 to-cyan-400' },
  { id: 'thank-you', label: 'Say Thank You', emoji: '🙏', color: 'from-yellow-400 to-orange-400' },
  { id: 'bug', label: 'Report a Bug', emoji: '🐛', color: 'from-red-400 to-pink-400' },
  { id: 'feature', label: 'Request Feature', emoji: '✨', color: 'from-purple-400 to-pink-400' },
  { id: 'compliment', label: 'Give Compliment', emoji: '⭐', color: 'from-indigo-400 to-purple-400' },
]

const route = useRoute()
const router = useRouter()

const currentStep = ref('type-selection') // type-selection, form, submitted
const selectedType = ref(null)
const isAnonymous = ref(true)
const loading = ref(false)
const error = ref(null)

// Form data
const formData = ref({
  name: '',
  email: '',
  message: '',
})

// Get ticket type from URL or random
onMounted(() => {
  const typeParam = route.query.type
  if (typeParam && ticketTypes.some(t => t.id === typeParam)) {
    selectedType.value = typeParam
    currentStep.value = 'form'
  } else if (typeParam) {
    // Invalid type parameter, stay in selection
    currentStep.value = 'type-selection'
  } else {
    currentStep.value = 'type-selection'
  }
})

const selectedTicketType = computed(() => {
  return ticketTypes.find(t => t.id === selectedType.value)
})

const selectType = (typeId) => {
  selectedType.value = typeId
  currentStep.value = 'form'
}

const goBack = () => {
  if (currentStep.value === 'form') {
    currentStep.value = 'type-selection'
    selectedType.value = null
  }
}

const submitTicket = async () => {
  error.value = null
  
  // Validation
  if (!formData.value.message.trim()) {
    error.value = 'Please write a message!'
    return
  }
  
  if (!isAnonymous.value) {
    if (!formData.value.name.trim()) {
      error.value = 'Please enter your name!'
      return
    }
    if (!formData.value.email.trim() || !formData.value.email.includes('@')) {
      error.value = 'Please enter a valid email!'
      return
    }
  }

  loading.value = true

  try {
    const response = await fetch('/api/tickets', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        type: selectedType.value,
        message: formData.value.message,
        isAnonymous: isAnonymous.value,
        name: isAnonymous.value ? null : formData.value.name,
        email: isAnonymous.value ? null : formData.value.email,
      }),
    })

    if (!response.ok) {
      throw new Error('Failed to send ticket')
    }

    currentStep.value = 'submitted'
  } catch (err) {
    error.value = err.message || 'Something went wrong!'
  } finally {
    loading.value = false
  }
}

const resetForm = () => {
  formData.value = { name: '', email: '', message: '' }
  isAnonymous.value = true
  currentStep.value = 'type-selection'
  selectedType.value = null
}
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
    <div class="w-full max-w-2xl">
      <!-- Type Selection -->
      <div
        v-if="currentStep === 'type-selection'"
        class="animate-fadeIn"
      >
        <div class="text-center mb-12">
          <h1 class="text-5xl font-bold mb-2 bg-gradient-to-r from-pink-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
            Support Tickets
          </h1>
          <p class="text-slate-300 text-lg">Choose what you'd like to send</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <button
            v-for="type in ticketTypes"
            :key="type.id"
            @click="selectType(type.id)"
            class="group relative overflow-hidden rounded-xl p-6 transition-all duration-300 hover:scale-105 active:scale-95"
            :class="`bg-gradient-to-br ${type.color} shadow-lg hover:shadow-2xl`"
          >
            <div class="relative z-10">
              <div class="text-5xl mb-3">{{ type.emoji }}</div>
              <h3 class="text-white font-bold text-lg">{{ type.label }}</h3>
            </div>
            <div class="absolute inset-0 opacity-0 group-hover:opacity-20 bg-white transition-opacity duration-300"></div>
          </button>
        </div>

        <div class="text-center text-slate-400 text-sm">
          <p>No type specified? Click any ticket type to begin.</p>
          <p v-if="route.query.type" class="text-red-400 mt-2">Unknown ticket type. Please select one.</p>
        </div>
      </div>

      <!-- Form -->
      <div v-if="currentStep === 'form'" class="animate-fadeIn">
        <div class="text-center mb-8">
          <div class="text-6xl mb-4">{{ selectedTicketType?.emoji }}</div>
          <h2 class="text-3xl font-bold text-white mb-2">{{ selectedTicketType?.label }}</h2>
          <p class="text-slate-300">Share what's on your mind</p>
        </div>

        <div class="bg-slate-800 bg-opacity-50 backdrop-blur-sm rounded-2xl p-8 border border-slate-700">
          <!-- Anonymous Toggle -->
          <div class="mb-6">
            <label class="flex items-center cursor-pointer">
              <input
                v-model="isAnonymous"
                type="checkbox"
                class="checkbox checkbox-sm"
              />
              <span class="ml-3 text-slate-300">Send anonymously</span>
            </label>
          </div>

          <!-- Contact Info -->
          <div v-if="!isAnonymous" class="space-y-4 mb-6 animate-fadeIn">
            <div>
              <label class="block text-slate-300 text-sm font-medium mb-2">Name (optional callback)</label>
              <input
                v-model="formData.name"
                type="text"
                placeholder="Your name"
                class="input input-bordered w-full bg-slate-700 border-slate-600 text-white placeholder-slate-500"
              />
            </div>
            <div>
              <label class="block text-slate-300 text-sm font-medium mb-2">Email (for reply)</label>
              <input
                v-model="formData.email"
                type="email"
                placeholder="your@email.com"
                class="input input-bordered w-full bg-slate-700 border-slate-600 text-white placeholder-slate-500"
              />
            </div>
          </div>

          <!-- Message -->
          <div class="mb-6">
            <label class="block text-slate-300 text-sm font-medium mb-2">Message</label>
            <textarea
              v-model="formData.message"
              placeholder="Write your message here..."
              class="textarea textarea-bordered w-full h-32 bg-slate-700 border-slate-600 text-white placeholder-slate-500 resize-none"
            ></textarea>
          </div>

          <!-- Error -->
          <div v-if="error" class="mb-6 p-4 bg-red-900 bg-opacity-30 border border-red-500 rounded-lg text-red-200">
            {{ error }}
          </div>

          <!-- Buttons -->
          <div class="flex gap-4">
            <button
              @click="goBack"
              class="btn btn-ghost flex-1 text-slate-300 hover:bg-slate-700"
            >
              Back
            </button>
            <button
              @click="submitTicket"
              :disabled="loading"
              :class="[
                'btn flex-1',
                selectedTicketType ? `bg-gradient-to-r ${selectedTicketType.color} border-none text-white hover:opacity-90` : 'btn-disabled',
              ]"
            >
              <span v-if="loading" class="loading loading-spinner loading-xs"></span>
              <span v-else>Send Ticket</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Submitted -->
      <div v-if="currentStep === 'submitted'" class="animate-fadeIn text-center">
        <div class="mb-8">
          <div class="text-7xl mb-6 animate-bounce">✨</div>
          <h2 class="text-4xl font-bold text-white mb-3">Thank you!</h2>
          <p class="text-slate-300 text-lg mb-2">Your {{ selectedTicketType?.label?.toLowerCase() }} has been sent</p>
          <p v-if="!isAnonymous && formData.email" class="text-slate-400">
            I'll get back to you at {{ formData.email }} soon!
          </p>
        </div>

        <div class="bg-slate-800 bg-opacity-50 backdrop-blur-sm rounded-2xl p-8 border border-slate-700 mb-8">
          <p class="text-slate-300 mb-4">
            Your message has been compiled into a support ticket and sent to hi@hanselwei.dev
          </p>
          <p class="text-slate-400 text-sm">Type: <strong>{{ selectedTicketType?.label }}</strong></p>
        </div>

        <button
          @click="resetForm"
          class="btn btn-primary w-full"
        >
          Send Another Ticket
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fadeIn {
  animation: fadeIn 0.5s ease-out;
}
</style>
