// ===== CONTACT COMPONENT =====
export function initializeContact() {
    const contactForm = document.querySelector('.contact-form');
    if (!contactForm) return;

    // Form validation and submission
    contactForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const formData = new FormData(contactForm);
        const submitBtn = contactForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;

        // Show loading state
        submitBtn.textContent = 'Sending...';
        submitBtn.disabled = true;

        try {
            // Validate form
            const validation = validateContactForm(formData);
            if (!validation.isValid) {
                showNotification(validation.message, 'error');
                return;
            }

            // Sends straight to the inbox (no email app opens)
            await sendMessage(formData);
            showNotification("Message sent! Thanks for reaching out, I'll get back to you soon.", 'success');
            contactForm.reset();

        } catch (error) {
            const msg = error?.message || 'Failed to send message. Please try again.';
            if (error?.isLimit) {
                // Monthly quota reached: a calm notice, shown longer so it can be read
                showNotification(msg, 'info', 10000);
            } else {
                showNotification(msg, 'error');
            }
            console.error('Form submission error:', error);
        } finally {
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }
    });

    // Real-time validation
    const formInputs = contactForm.querySelectorAll('input, textarea');
    formInputs.forEach(input => {
        input.addEventListener('blur', () => validateField(input));
        input.addEventListener('input', () => clearFieldError(input));
    });

    // Social links tracking
    const socialLinks = document.querySelectorAll('.social-link');
    socialLinks.forEach(link => {
        link.addEventListener('click', () => {
            const platform = link.getAttribute('data-platform');
            const url = link.getAttribute('href');
            trackSocialClick(platform, url);
        });
    });
}

// Contact messages go to the inbox linked to the Web3Forms access key (the hidden
// "access_key" field in components/contact.html). Web3Forms is a free form-to-email service,
// so the static site can send mail without a server, and it needs no per-domain activation.
const FORM_ENDPOINT = 'https://api.web3forms.com/submit';

// The free Web3Forms plan takes 250 messages a month, then refuses new ones until next month.
// Its exact error text isn't documented, so match on HTTP 429 or limit-style wording.
const LIMIT_PATTERN = /limit|quota|exceed|monthly|upgrade/i;
const LIMIT_MESSAGE = "Thank you for reaching out! My inbox has reached its message limit for this month, " +
    "so I can't receive new messages here right now. Please try again next month, " +
    "or connect with me on LinkedIn in the meantime.";

async function sendMessage(formData) {
    // Spam trap: real visitors never see or fill the hidden "botcheck" field
    if (formData.get('botcheck')) return;

    const name = formData.get('name')?.trim();
    const email = formData.get('email')?.trim();
    const subject = formData.get('subject')?.trim() || 'New message';
    const message = formData.get('message')?.trim();

    let res;
    try {
        res = await fetch(FORM_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
                access_key: formData.get('access_key'),
                name,
                email,
                message,
                replyto: email,                        // "Reply" in the inbox goes to the visitor
                // Sender's name + email in the subject, so Gmail keeps each visitor in their own thread
                subject: `Website contact: ${subject} (from ${name}, ${email})`,
                from_name: 'meetsourabh.com'
            })
        });
    } catch {
        throw new Error('Could not reach the mail service. Please check your connection and try again.');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || String(data.success) !== 'true') {
        if (res.status === 429 || LIMIT_PATTERN.test(data.message || '')) {
            throw Object.assign(new Error(LIMIT_MESSAGE), { isLimit: true });
        }
        throw new Error(data.message || 'Failed to send message. Please try again.');
    }
}


// validation helpers (unchanged)
function validateContactForm(formData) {
    const name = formData.get('name')?.trim();
    const email = formData.get('email')?.trim();
    const message = formData.get('message')?.trim();

    if (!name || name.length < 2) {
        return { isValid: false, message: 'Please enter a valid name (at least 2 characters)' };
    }
    if (!email || !isValidEmail(email)) {
        return { isValid: false, message: 'Please enter a valid email address' };
    }
    if (!message || message.length < 10) {
        return { isValid: false, message: 'Please enter a message (at least 10 characters)' };
    }
    return { isValid: true };
}

function validateField(field) {
    const value = field.value.trim();
    const fieldName = field.name;

    let isValid = true, errorMessage = '';
    switch (fieldName) {
        case 'name':
            if (!value || value.length < 2) { isValid = false; errorMessage = 'Name must be at least 2 characters'; }
            break;
        case 'email':
            if (!value || !isValidEmail(value)) { isValid = false; errorMessage = 'Please enter a valid email address'; }
            break;
        case 'message':
            if (!value || value.length < 10) { isValid = false; errorMessage = 'Message must be at least 10 characters'; }
            break;
    }

    if (!isValid) { showFieldError(field, errorMessage); } else { clearFieldError(field); }
    return isValid;
}

function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function showFieldError(field, message) {
    clearFieldError(field);
    field.classList.add('error');
    const errorDiv = document.createElement('div');
    errorDiv.className = 'field-error';
    errorDiv.textContent = message;
    errorDiv.style.cssText = `
        color: #dc3545;
        font-size: 0.875rem;
        margin-top: 5px;
        display: block;
    `;
    field.parentNode.appendChild(errorDiv);
}

function clearFieldError(field) {
    field.classList.remove('error');
    const existingError = field.parentNode.querySelector('.field-error');
    if (existingError) existingError.remove();
}

function trackSocialClick(platform, url) {
    console.log(`Social media click: ${platform} - ${url}`);
    if (typeof gtag !== 'undefined') {
        gtag('event', 'social_click', {
            'event_category': 'engagement',
            'event_label': platform,
            'value': 1
        });
    }
}

function showNotification(message, type = 'info', duration = 5000) {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.setAttribute('role', type === 'error' ? 'alert' : 'status');
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        max-width: min(420px, calc(100vw - 40px));
        line-height: 1.45;
        padding: 15px 20px;
        border-radius: 5px;
        color: white;
        font-weight: 500;
        z-index: 1000;
        transform: translateX(100%);
        transition: transform 0.3s ease;
        background: ${type === 'success' ? '#28a745' : type === 'error' ? '#dc3545' : '#007bff'};
    `;
    document.body.appendChild(notification);
    setTimeout(() => { notification.style.transform = 'translateX(0)'; }, 100);
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => { document.body.removeChild(notification); }, 300);
    }, duration);
}
