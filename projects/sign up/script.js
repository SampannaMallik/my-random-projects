document.getElementById('sign-up-form').addEventListener('submit', function(event) {
    event.preventDefault();
    const username = document.getElementById('username').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm-password').value;

    if (password !== confirmPassword) {
        alert('Passwords do not match!');
        return;
    }

    // Add your sign-up logic here
    console.log('Username:', username);
    console.log('Email:', email);
    console.log('Password:', password);
});
