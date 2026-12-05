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
            showNotification(msg, 'error');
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

// Contact messages go to this inbox through FormSubmit (formsubmit.co), a free form-to-email
// service, so the static site can send mail without a server. The very first message
// triggers an "Activate Form" email to this address; once that link is clicked, every
// message is delivered straight to the inbox.
const CONTACT_INBOX = 'sales@datacluster.ai';
const FORM_ENDPOINT = `https://formsubmit.co/ajax/${CONTACT_INBOX}`;

async function sendMessage(formData) {
    // Spam trap: real visitors never see or fill the hidden "_honey" field
    if (formData.get('_honey')) return;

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
                name,
                email,
                subject,
                message,
                _replyto: email,                       // "Reply" in the inbox goes to the visitor
                // Sender's name + email in the subject, so Gmail keeps each visitor in their own thread
                _subject: `Website contact: ${subject} (from ${name}, ${email})`,
                _template: 'basic',                    // plain email layout instead of a table
                _captcha: 'false'
            })
        });
    } catch {
        throw new Error('Could not reach the mail service. Please check your connection and try again.');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || String(data.success) !== 'true') {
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

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.setAttribute('role', type === 'error' ? 'alert' : 'status');
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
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
    }, 5000);
}
