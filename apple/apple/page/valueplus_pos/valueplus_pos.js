// ═══════════════════════════════════════════════════════════
// 💼 VALUEPLUS POS - ENHANCED UI VERSION
// Modern Design · Better UX · Colored Buttons
// ADAPTED FOR BACKEND COMPATIBILITY
// ═══════════════════════════════════════════════════════════

frappe.pages['valueplus-pos'].on_page_load = function(wrapper) {
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: '💼 ValuePlus POS',
        single_column: true
    });
    
    new ValuePlusPOS(page);
}

class ValuePlusPOS {
    constructor(page) {
        this.page = page;
        this.wrapper = $(this.page.body);
        this.terminal = null;
        this.company = null;
        this.companyData = null;
        this.cart = [];
        this.customer = null;
        this.selectedPaymentMode = 'Cash';
        this.discount = 0;
        this.allProducts = [];
        this.currentUser = frappe.session.user_fullname || frappe.session.user;
        this.taxableAmount = 0;
        this.taxExemptAmount = 0;
        this.taxAmount = 0;
        this.vatRate = 7.5;
        this.session = null;
        this.userProfile = null;
        this.terminals = [];
        this.heldTransactions = [];
        
        this.setup();
    }
    
    setup() {
        this.show_pin_login();
    }

    show_pin_login() {
        this.wrapper.html(`
            <div class="valueplus-pos-login">
                <div class="login-container">
                    <div class="login-header">
                        <div class="login-icon">💼</div>
                        <h2>ValuePlus POS</h2>
                        <p>Enter your PIN to continue</p>
                    </div>
                    <div class="login-form">
                        <input type="password" 
                               id="pin-input" 
                               class="pin-input" 
                               placeholder="Enter PIN" 
                               maxlength="6"
                               autocomplete="off">
                        <button class="btn btn-primary btn-lg" id="login-btn">
                            <span>🔐</span> Login
                        </button>
                    </div>
                    <div class="login-footer">
                        <small>Powered by ValuePlus POS System</small>
                    </div>
                </div>
            </div>
        `);

        this.apply_login_styling();
        
        $('#pin-input').focus();
        
        $('#pin-input').on('keypress', (e) => {
            if (e.which === 13) {
                this.authenticate();
            }
        });
        
        $('#login-btn').on('click', () => {
            this.authenticate();
        });
    }

    async authenticate() {
        const pin = $('#pin-input').val();
        
        if (!pin || pin.length < 4) {
            this.show_alert('Please enter a valid PIN', 'red');
            return;
        }

        const $loginBtn = $('#login-btn');
        const originalText = $loginBtn.html();
        $loginBtn.prop('disabled', true).html('<span>⏳</span> Authenticating...');

        try {
            const result = await frappe.call({
                method: 'apple.apple.page.valueplus_pos.valueplus_pos.authenticate_pos_user',
                args: { pin_code: pin }
            });
            
            if (result.message && result.message.success) {
                this.userProfile = result.message.user_profile;
                this.terminals = result.message.terminals || [];
                
                this.show_alert(`Welcome, ${this.userProfile.full_name}!`, 'green');
                
                if (this.terminals.length === 0) {
                    this.show_alert('No terminals available', 'orange');
                    return;
                }
                
                // Check for existing session
                await this.check_active_session();
                
                // Show terminal selection or main interface
                if (this.terminals.length === 1 && this.session) {
                    this.terminal = this.terminals[0];
                    this.render_interface();
                    this.load_products();
                    this.load_held_transactions();
                } else {
                    this.show_terminal_selection();
                }
            } else {
                this.show_alert(result.message.error || 'Authentication failed', 'red');
                $('#pin-input').val('').focus();
                $loginBtn.prop('disabled', false).html(originalText);
            }
        } catch (error) {
            console.error('Authentication error:', error);
            this.show_alert('Authentication failed', 'red');
            $('#pin-input').val('').focus();
            $loginBtn.prop('disabled', false).html(originalText);
        }
    }

    async check_active_session() {
        try {
            const result = await frappe.call({
                method: 'apple.apple.page.valueplus_pos.valueplus_pos.get_active_session'
            });
            
            if (result.message && result.message.success && result.message.has_session) {
                this.session = result.message.session;
                
                // Find matching terminal
                const matchingTerminal = this.terminals.find(t => t.name === this.session.terminal);
                if (matchingTerminal) {
                    this.terminal = matchingTerminal;
                }
            }
        } catch (error) {
            console.error('Check session error:', error);
        }
    }

    show_terminal_selection() {
        this.wrapper.html(`
            <div class="terminal-selection">
                <div class="selection-header">
                    <div>
                        <h2>Select Terminal</h2>
                        <p>Welcome, ${this.userProfile.full_name}</p>
                    </div>
                    <button class="btn btn-danger btn-sm" id="logout-btn">
                        <span>🚪</span> Logout
                    </button>
                </div>
                <div class="terminals-grid">
                    ${this.terminals.map(terminal => `
                        <div class="terminal-card ${terminal.status === 'Active' ? 'active' : 'inactive'}" 
                             data-terminal='${JSON.stringify(terminal).replace(/'/g, "&#39;")}'>
                            <div class="terminal-icon">🖥️</div>
                            <h3>${terminal.terminal_name}</h3>
                            <p class="terminal-code">${terminal.terminal_code}</p>
                            <div class="terminal-info">
                                <div><strong>Company:</strong> ${terminal.company_name}</div>
                                <div><strong>Warehouse:</strong> ${terminal.warehouse}</div>
                            </div>
                            <div class="terminal-status ${terminal.status.toLowerCase()}">
                                ${terminal.status}
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `);

        this.apply_selection_styling();
        
        $('.terminal-card.active').on('click', (e) => {
            const terminal = JSON.parse($(e.currentTarget).attr('data-terminal').replace(/&#39;/g, "'"));
            this.select_terminal(terminal);
        });
        
        $('#logout-btn').on('click', () => {
            this.show_pin_login();
        });
    }

    async select_terminal(terminal) {
        this.terminal = terminal;
        this.vatRate = parseFloat(terminal.default_vat_rate || 7.5);
        
        // Check if we already have a session for this terminal
        if (this.session && this.session.terminal === terminal.name) {
            this.render_interface();
            this.load_products();
            this.load_held_transactions();
        } else {
            await this.prompt_open_session();
        }
    }

    async prompt_open_session() {
        const d = new frappe.ui.Dialog({
            title: 'Open Session',
            fields: [
                {
                    fieldtype: 'Currency',
                    label: 'Opening Cash Balance',
                    fieldname: 'opening_cash',
                    reqd: 1,
                    default: 0
                },
                {
                    fieldtype: 'Small Text',
                    label: 'Opening Notes',
                    fieldname: 'opening_notes'
                }
            ],
            primary_action_label: 'Open Session',
            primary_action: async (values) => {
                d.hide();
                await this.open_session(values.opening_cash, values.opening_notes);
            }
        });
        d.show();
    }

    async open_session(opening_cash, opening_notes) {
        try {
            const result = await frappe.call({
                method: 'apple.apple.page.valueplus_pos.valueplus_pos.open_pos_session',
                args: {
                    terminal: this.terminal.name,
                    opening_cash: opening_cash,
                    opening_notes: opening_notes || ''
                }
            });
            
            if (result.message && result.message.success) {
                this.session = result.message.session;
                this.show_alert('Session opened successfully', 'green');
                this.render_interface();
                this.load_products();
                this.load_held_transactions();
            } else {
                this.show_alert(result.message.error || 'Failed to open session', 'red');
            }
        } catch (error) {
            console.error('Open session error:', error);
            this.show_alert('Failed to open session', 'red');
        }
    }

    render_interface() {
        this.wrapper.html(`
            <div class="valueplus-pos-system">
                <!-- Header -->
                <div class="pos-header">
                    <div class="header-left">
                        ${this.terminal.company_logo ? `<img src="${this.terminal.company_logo}" class="company-logo" style="max-height: 40px;">` : ''}
                        <div class="title">
                            <h3 id="company-name">${this.terminal.company_name}</h3>
                            <small>${this.get_greeting()}</small>
                        </div>
                    </div>
                    
                    <div class="header-center">
                        <div class="terminal-info">
                            <strong>🖥️ ${this.terminal.terminal_name}</strong>
                            <small>Session: ${this.session ? this.session.name : 'No Session'}</small>
                        </div>
                    </div>
                    
                    <div class="header-right">
                        <button class="btn btn-warning btn-sm" id="session-btn">
                            <span>⏰</span> Session
                        </button>
                        <button class="btn btn-info btn-sm" id="reports-btn">
                            <span>📊</span> Reports
                        </button>
                        <button class="btn btn-danger btn-sm" id="logout-btn">
                            <span>🚪</span> Logout
                        </button>
                    </div>
                </div>
                
                <!-- Main Content -->
                <div class="pos-main">
                    <!-- Left: Products -->
                    <div class="products-section">
                        <div class="products-header">
                            <h4>📦 Products</h4>
                            <div class="search-bar">
                                <input type="text" id="product-search" placeholder="🔍 Search products or scan barcode..." class="search-input">
                            </div>
                            <div class="categories-strip" id="categories-strip">
                                <button class="category-chip active" data-category="">
                                    <span class="chip-icon">⭐</span>
                                    <span>All Items</span>
                                </button>
                            </div>
                        </div>
                        
                        <div class="products-grid" id="products-grid">
                            <div class="loading">⏳ Loading products...</div>
                        </div>
                    </div>
                    
                    <!-- Right: Cart & Checkout -->
                    <div class="checkout-section">
                        <!-- Customer -->
                        <div class="customer-section">
                            <div class="section-header">
                                <h4>👤 Customer</h4>
                            </div>
                            <div class="customer-search-wrapper">
                                <input type="text" id="customer-search" placeholder="Search customer..." class="search-input-sm">
                                <button class="btn btn-sm btn-primary" id="search-customer-btn">
                                    <span>🔍</span> Search
                                </button>
                            </div>
                            <div class="customer-display" id="customer-display">
                                <div class="walk-in-customer">Walk-In Customer</div>
                            </div>
                            <div class="customer-actions">
                                <button class="btn btn-secondary btn-sm" id="new-customer-btn">
                                    <span>➕</span> New Customer
                                </button>
                                <button class="btn btn-danger btn-sm" id="clear-customer-btn" style="display:none;">
                                    <span>❌</span> Clear
                                </button>
                            </div>
                        </div>
                        
                        <!-- Cart -->
                        <div class="cart-section">
                            <div class="section-header">
                                <h4>🛒 Cart <span class="badge" id="cart-count">0</span></h4>
                                <button class="btn btn-danger btn-xs" id="clear-cart-btn">Clear All</button>
                            </div>
                            
                            <div class="cart-items" id="cart-items">
                                <div class="empty-cart">
                                    <div class="empty-icon">🛒</div>
                                    <p>Cart is empty</p>
                                </div>
                            </div>
                            
                            <div class="cart-totals">
                                <div class="total-row">
                                    <span>Subtotal:</span>
                                    <span id="subtotal">₦0.00</span>
                                </div>
                                <div class="total-row discount-row">
                                    <div class="discount-field">
                                        <span>Discount:</span>
                                        <input type="number" id="discount-input" value="0" min="0" max="${this.userProfile.permissions.max_discount_percentage || 100}" step="0.01">
                                        <span>%</span>
                                        <span id="discount-amount">(₦0.00)</span>
                                    </div>
                                </div>
                                <div class="total-row">
                                    <span>VAT (<span id="vat-rate">${this.vatRate}</span>%):</span>
                                    <span id="tax-amount">₦0.00</span>
                                </div>
                                <div class="total-row grand-total">
                                    <span>GRAND TOTAL:</span>
                                    <span id="grand-total">₦0.00</span>
                                </div>
                            </div>
                        </div>
                        
                        <!-- Payment -->
                        <div class="payment-section">
                            <div class="section-header">
                                <h4>💳 Payment</h4>
                            </div>
                            <div class="payment-modes" id="payment-modes">
                                <button class="payment-btn active" data-mode="Cash">
                                    <span>💵</span> Cash
                                </button>
                                <button class="payment-btn" data-mode="Card">
                                    <span>💳</span> Card
                                </button>
                                <button class="payment-btn" data-mode="Transfer">
                                    <span>🏦</span> Transfer
                                </button>
                            </div>
                            
                            <div class="payment-amount">
                                <input type="number" id="amount-received" placeholder="Amount Received" class="amount-input" step="0.01">
                                <div class="quick-amounts">
                                    <button class="quick-amt" data-amount="500">₦500</button>
                                    <button class="quick-amt" data-amount="1000">₦1K</button>
                                    <button class="quick-amt" data-amount="2000">₦2K</button>
                                    <button class="quick-amt" data-amount="5000">₦5K</button>
                                    <button class="quick-amt" data-amount="10000">₦10K</button>
                                    <button class="quick-amt" data-amount="20000">₦20K</button>
                                </div>
                                <div class="change-display" id="change-display"></div>
                            </div>
                            
                            <div class="action-buttons">
                                <button class="btn btn-secondary btn-sm" id="hold-btn">
                                    <span>⏸️</span> Hold
                                </button>
                                <button class="btn btn-warning btn-sm" id="recall-btn">
                                    <span>📋</span> Recall
                                </button>
                                <button class="btn btn-success btn-lg" id="complete-sale-btn">
                                    <span>✨</span> Complete Sale
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `);

        this.bind_events();
        this.apply_styling();
    }

    get_greeting() {
        const hour = new Date().getHours();
        let greeting = 'Good Evening';
        if (hour < 12) greeting = 'Good Morning';
        else if (hour < 17) greeting = 'Good Afternoon';
        return `${greeting}, ${this.userProfile.full_name}`;
    }

    async load_products() {
        $('#products-grid').html('<div class="loading">⏳ Loading products...</div>');
        
        try {
            const result = await frappe.call({
                method: 'apple.apple.page.valueplus_pos.valueplus_pos.get_product_catalog',
                args: {
                    warehouse: this.terminal.warehouse,
                    search: $('#product-search').val() || '',
                    category: $('.category-chip.active').data('category') || '',
                    limit: 100
                }
            });
            
            if (result.message && result.message.success) {
                this.allProducts = result.message.products || [];
                this.categories = result.message.categories || [];
                
                this.render_categories();
                this.render_products(this.allProducts);
                
                this.show_alert(`${this.allProducts.length} products loaded`, 'green');
            } else {
                throw new Error(result.message.error || 'Failed to load products');
            }
        } catch (error) {
            console.error('Load products error:', error);
            this.show_alert('Failed to load products', 'red');
            $('#products-grid').html(`
                <div class="error-state">
                    <div class="empty-icon">❌</div>
                    <p>Failed to load products</p>
                </div>
            `);
        }
    }

    render_categories() {
        let html = `
            <button class="category-chip active" data-category="">
                <span class="chip-icon">⭐</span>
                <span>All Items</span>
            </button>
        `;
        
        const iconMap = {
            'Food': '🍕', 'Drinks': '🍹', 'Coffee': '☕', 'Dessert': '🍰',
            'Salad': '🥗', 'Burger': '🍔', 'Beverages': '🥤', 'Ice Cream': '🍦',
            'Snacks': '🍿', 'Alcohol': '🍺', 'Default': '📦'
        };
        
        if (this.categories && this.categories.length > 0) {
            this.categories.forEach(cat => {
                const icon = iconMap[cat.name] || iconMap['Default'];
                html += `
                    <button class="category-chip" data-category="${cat.name}">
                        <span class="chip-icon">${icon}</span>
                        <span>${cat.name}</span>
                    </button>
                `;
            });
        }
        
        $('#categories-strip').html(html);
    }

    render_products(products) {
        if (!products || products.length === 0) {
            $('#products-grid').html(`
                <div class="empty-state">
                    <div class="empty-icon">📦</div>
                    <p>No products found</p>
                </div>
            `);
            return;
        }

        let html = products.map(p => {
            const stock = p.available_qty || 0;
            const stock_class = stock <= 0 ? 'out-of-stock' : '';
            const vat_badge = p.is_vat_exempt ? '<div class="vat-badge">VAT Free</div>' : '';
            const price = parseFloat(p.price || p.selling_rate || 0);
            const emoji = this.get_product_emoji(p.item_name);
            
            return `
                <div class="product-card ${stock_class} ${p.is_vat_exempt ? 'vat-exempt' : ''}" 
                     data-item-code="${p.item_code}"
                     data-item-name="${p.item_name}"
                     data-price="${price}"
                     data-vat-exempt="${p.is_vat_exempt || 0}"
                     data-stock="${stock}">
                    <div class="product-icon">${emoji}</div>
                    <div class="product-name">${p.item_name}</div>
                    <div class="product-price">₦${this.format_currency(price)}</div>
                    <div class="product-stock">${stock <= 0 ? '❌ Out of Stock' : `✅ ${stock} available`}</div>
                    ${vat_badge}
                </div>
            `;
        }).join('');
        
        $('#products-grid').html(html);
    }

    get_product_emoji(item_name) {
        const name = (item_name || '').toLowerCase();
        const emojiMap = {
            'pizza': '🍕', 'burger': '🍔', 'coffee': '☕', 'tea': '🍵',
            'cake': '🍰', 'ice': '🍦', 'drink': '🥤', 'soda': '🥤',
            'wine': '🍷', 'beer': '🍺', 'salad': '🥗', 'chicken': '🍗',
            'fish': '🐟', 'rice': '🍚', 'pasta': '🍝', 'bread': '🍞',
            'sandwich': '🥪', 'fries': '🍟', 'hot dog': '🌭'
        };
        
        for (let key in emojiMap) {
            if (name.includes(key)) return emojiMap[key];
        }
        return '📦';
    }

    async search_products() {
        const term = $('#product-search').val().trim();
        await this.load_products();
    }

    async search_customer() {
        const term = $('#customer-search').val().trim();
        if (!term) {
            this.show_alert('Enter customer details', 'orange');
            return;
        }

        try {
            const result = await frappe.call({
                method: 'apple.apple.page.valueplus_pos.valueplus_pos.search_customers',
                args: { 
                    search_term: term,
                    company: this.terminal.company
                }
            });

            if (result.message && result.message.success && result.message.customers.length > 0) {
                const customers = result.message.customers;
                this.show_customer_dialog(customers);
            } else {
                this.show_alert('No customers found', 'orange');
            }
        } catch (error) {
            console.error('Search customer error:', error);
            this.show_alert('Failed to search customers', 'red');
        }
    }

    show_customer_dialog(customers) {
        const d = new frappe.ui.Dialog({
            title: 'Select Customer',
            fields: [{
                fieldtype: 'HTML',
                options: `
                    <div class="customer-results">
                        <h4>Found ${customers.length} Customers</h4>
                        <div class="customer-list" style="max-height: 300px; overflow-y: auto; margin-top: 10px;">
                            ${customers.map(customer => `
                                <div class="customer-item" 
                                     data-customer='${JSON.stringify(customer).replace(/'/g, "&#39;")}' 
                                     style="padding: 12px; border: 1px solid #ddd; margin: 5px; cursor: pointer; border-radius: 5px;">
                                    <strong>${customer.customer_name}</strong><br>
                                    <small>${customer.mobile_no || ''} ${customer.email_id ? `| ${customer.email_id}` : ''}</small>
                                    ${customer.loyalty_points ? `<div style="color: #28a745; font-size: 11px;">🎁 ${customer.loyalty_points} points</div>` : ''}
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `
            }]
        });
        
        d.show();
        
        d.$wrapper.find('.customer-item').on('click', function() {
            const customer = JSON.parse($(this).attr('data-customer').replace(/&#39;/g, "'"));
            this.set_customer(customer);
            d.hide();
        }.bind(this));
    }

    set_customer(customer) {
        this.customer = customer;
        $('#customer-search').val(customer.customer_name);
        $('#customer-display').html(`
            <div class="selected-customer">
                <strong>${customer.customer_name}</strong>
                ${customer.mobile_no ? `<div>📱 ${customer.mobile_no}</div>` : ''}
                ${customer.email_id ? `<div>✉️ ${customer.email_id}</div>` : ''}
                ${customer.loyalty_points ? `<div style="color: #28a745;">🎁 ${customer.loyalty_points} loyalty points</div>` : ''}
            </div>
        `);
        $('#clear-customer-btn').show();
    }

    clear_customer() {
        this.customer = null;
        $('#customer-search').val('');
        $('#customer-display').html('<div class="walk-in-customer">Walk-In Customer</div>');
        $('#clear-customer-btn').hide();
    }

    async create_new_customer() {
        const d = new frappe.ui.Dialog({
            title: 'Create New Customer',
            fields: [
                {
                    fieldtype: 'Data',
                    label: 'Customer Name',
                    fieldname: 'customer_name',
                    reqd: 1
                },
                {
                    fieldtype: 'Data',
                    label: 'Mobile Number',
                    fieldname: 'mobile_no',
                    reqd: 1
                },
                {
                    fieldtype: 'Data',
                    label: 'Email Address',
                    fieldname: 'email'
                }
            ],
            primary_action_label: 'Create Customer',
            primary_action: async (values) => {
                try {
                    const result = await frappe.call({
                        method: 'apple.apple.page.valueplus_pos.valueplus_pos.create_quick_customer',
                        args: {
                            customer_name: values.customer_name,
                            mobile_no: values.mobile_no,
                            email: values.email,
                            company: this.terminal.company
                        }
                    });

                    if (result.message && result.message.success) {
                        const customer = result.message.customer;
                        this.set_customer(customer);
                        d.hide();
                        this.show_alert('Customer created successfully', 'green');
                    } else {
                        this.show_alert(result.message.error || 'Failed to create customer', 'red');
                    }
                } catch (error) {
                    console.error('Create customer error:', error);
                    this.show_alert('Failed to create customer', 'red');
                }
            }
        });
        d.show();
    }

    add_to_cart(item_code, item_name, price, is_vat_exempt, stock) {
        if (stock <= 0) {
            this.show_alert('Out of stock', 'red');
            return;
        }
        
        const existing = this.cart.find(i => i.item_code === item_code);
        
        if (existing) {
            if (existing.qty + 1 > stock) {
                this.show_alert('Insufficient stock', 'orange');
                return;
            }
            existing.qty += 1;
            existing.amount = existing.qty * existing.rate;
        } else {
            this.cart.push({
                item_code: item_code,
                item_name: item_name,
                rate: parseFloat(price),
                qty: 1,
                amount: parseFloat(price),
                is_vat_exempt: is_vat_exempt === 1 || is_vat_exempt === '1' || is_vat_exempt === true,
                stock: stock
            });
        }

        this.update_cart_display();
        this.show_alert(`✅ ${item_name} added`, 'green');
    }

    update_cart_display() {
        if (this.cart.length === 0) {
            $('#cart-items').html(`
                <div class="empty-cart">
                    <div class="empty-icon">🛒</div>
                    <p>Cart is empty</p>
                </div>
            `);
            $('#cart-count').text('0');
            this.calculate_totals();
            return;
        }

        const html = this.cart.map((item, idx) => {
            const vatClass = item.is_vat_exempt ? 'vat-exempt' : '';
            return `
                <div class="cart-item ${vatClass}">
                    <div class="item-details">
                        <div class="item-name">${item.item_name}</div>
                        <div class="item-price">₦${this.format_currency(item.rate)} × ${item.qty}</div>
                    </div>
                    <div class="item-actions">
                        <div class="qty-control">
                            <button class="qty-btn minus" data-idx="${idx}">−</button>
                            <input type="number" class="qty-value" value="${item.qty}" data-idx="${idx}" min="1" max="${item.stock}">
                            <button class="qty-btn plus" data-idx="${idx}">+</button>
                        </div>
                        <div class="item-total">₦${this.format_currency(item.amount)}</div>
                        ${this.userProfile.permissions.can_delete_items ? `<button class="remove-btn" data-idx="${idx}">🗑️</button>` : ''}
                    </div>
                </div>
            `;
        }).join('');

        $('#cart-items').html(html);
        $('#cart-count').text(this.cart.length);
        this.calculate_totals();
    }

    update_item_qty(idx, new_qty) {
        if (new_qty <= 0) {
            if (this.userProfile.permissions.can_delete_items) {
                this.cart.splice(idx, 1);
            } else {
                this.show_alert('No permission to delete items', 'red');
                return;
            }
        } else if (new_qty > this.cart[idx].stock) {
            this.show_alert('Insufficient stock', 'orange');
            return;
        } else {
            this.cart[idx].qty = new_qty;
            this.cart[idx].amount = new_qty * this.cart[idx].rate;
        }
        this.update_cart_display();
    }

    clear_cart() {
        if (this.cart.length === 0) return;
        frappe.confirm('Clear cart?', () => {
            this.cart = [];
            this.update_cart_display();
            this.show_alert('Cart cleared', 'green');
        });
    }

    calculate_totals() {
        const subtotal = this.cart.reduce((sum, item) => sum + item.amount, 0);
        const discountPercent = parseFloat($('#discount-input').val()) || 0;
        
        // Check discount permission
        if (discountPercent > 0 && !this.userProfile.permissions.can_give_discount) {
            $('#discount-input').val(0);
            this.show_alert('No permission to give discount', 'red');
            return;
        }
        
        if (discountPercent > this.userProfile.permissions.max_discount_percentage) {
            $('#discount-input').val(this.userProfile.permissions.max_discount_percentage);
            this.show_alert(`Maximum discount is ${this.userProfile.permissions.max_discount_percentage}%`, 'orange');
            return;
        }
        
        const discountAmount = (subtotal * discountPercent) / 100;
        const afterDiscount = subtotal - discountAmount;
        
        let taxableAmount = 0;
        let taxExemptAmount = 0;
        
        this.cart.forEach(item => {
            const itemAfterDiscount = item.amount * ((100 - discountPercent) / 100);
            if (item.is_vat_exempt) {
                taxExemptAmount += itemAfterDiscount;
            } else {
                taxableAmount += itemAfterDiscount;
            }
        });
        
        const taxAmount = taxableAmount * (this.vatRate / 100);
        const grandTotal = afterDiscount + taxAmount;
        
        $('#subtotal').text(`₦${this.format_currency(subtotal)}`);
        $('#discount-amount').text(`(₦${this.format_currency(discountAmount)})`);
        $('#tax-amount').text(`₦${this.format_currency(taxAmount)}`);
        $('#grand-total').text(`₦${this.format_currency(grandTotal)}`);
        
        this.currentTotal = grandTotal;
        this.taxableAmount = taxableAmount;
        this.taxExemptAmount = taxExemptAmount;
        this.taxAmount = taxAmount;
        
        this.calculate_change();
    }

    calculate_change() {
        if (this.selectedPaymentMode !== 'Cash') {
            $('#change-display').hide();
            return;
        }
        
        const received = parseFloat($('#amount-received').val()) || 0;
        const total = this.currentTotal || 0;
        
        if (received === 0) {
            $('#change-display').hide();
            return;
        }
        
        const change = received - total;
        
        if (change >= 0) {
            $('#change-display').html(`
                <div class="change-positive">
                    <strong>Change:</strong> ₦${this.format_currency(change)}
                </div>
            `).show();
        } else {
            $('#change-display').html(`
                <div class="change-negative">
                    <strong>Short:</strong> ₦${this.format_currency(Math.abs(change))}
                </div>
            `).show();
        }
    }

    async complete_sale() {
        if (this.cart.length === 0) {
            this.show_alert('Cart is empty', 'red');
            return;
        }
        
        if (this.selectedPaymentMode === 'Cash') {
            const received = parseFloat($('#amount-received').val()) || 0;
            if (received < this.currentTotal) {
                this.show_alert('Insufficient amount', 'red');
                return;
            }
        }

        const $completeBtn = $('#complete-sale-btn');
        const originalText = $completeBtn.html();
        $completeBtn.prop('disabled', true).html('<span>⏳</span> Processing...');

        try {
            const paidAmount = this.selectedPaymentMode === 'Cash' ? 
                parseFloat($('#amount-received').val()) : this.currentTotal;
            
            const transaction_data = {
                session: this.session.name,
                customer: this.customer ? this.customer.name : null,
                items: this.cart.map(item => ({
                    item_code: item.item_code,
                    item_name: item.item_name,
                    qty: item.qty,
                    rate: item.rate,
                    amount: item.amount,
                    is_vat_exempt: item.is_vat_exempt
                })),
                discount_type: 'Percentage',
                discount_value: parseFloat($('#discount-input').val()) || 0,
                payments: [{
                    mode_of_payment: this.selectedPaymentMode,
                    amount: paidAmount
                }],
                price_list: 'Standard Selling',
                is_return: 0
            };
            
            const result = await frappe.call({
                method: 'apple.apple.page.valueplus_pos.valueplus_pos.create_pos_transaction',
                args: {
                    transaction_data: JSON.stringify(transaction_data)
                }
            });
            
            if (result.message && result.message.success) {
                await this.show_success_dialog(result.message);
                this.reset_pos();
                await this.load_products();
            } else {
                throw new Error(result.message.error || 'Failed to create transaction');
            }
        } catch (error) {
            console.error('Complete sale error:', error);
            this.show_alert(error.message || 'Failed to complete sale', 'red');
        } finally {
            $completeBtn.prop('disabled', false).html(originalText);
        }
    }

    async show_success_dialog(sale_result) {
        return new Promise(resolve => {
            const d = new frappe.ui.Dialog({
                title: '✅ Sale Completed',
                size: 'large',
                fields: [{
                    fieldtype: 'HTML',
                    options: `
                        <div style="text-align:center; padding:15px;">
                            <div style="font-size:40px; color:#28a745; margin-bottom:15px;">✅</div>
                            <h3>Sale Completed Successfully!</h3>
                            <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin: 15px 0;">
                                <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                                    <span>Invoice:</span>
                                    <strong>${sale_result.invoice}</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 1.2em;">
                                    <span>Total Amount:</span>
                                    <strong>₦${this.format_currency(sale_result.grand_total)}</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                                    <span>Paid Amount:</span>
                                    <strong>₦${this.format_currency(sale_result.paid_amount)}</strong>
                                </div>
                                ${sale_result.change_amount > 0 ? `
                                <div style="display: flex; justify-content: space-between; color: #28a745;">
                                    <span>Change Given:</span>
                                    <strong>₦${this.format_currency(sale_result.change_amount)}</strong>
                                </div>
                                ` : ''}
                                ${sale_result.loyalty_points_earned > 0 ? `
                                <div style="display: flex; justify-content: space-between; color: #17a2b8; margin-top: 8px;">
                                    <span>🎁 Loyalty Points Earned:</span>
                                    <strong>${sale_result.loyalty_points_earned}</strong>
                                </div>
                                ` : ''}
                            </div>
                        </div>
                    `
                }],
                primary_action_label: '🖨️ Print Receipt',
                primary_action: () => {
                    this.print_receipt(sale_result);
                    d.hide();
                    resolve();
                },
                secondary_action_label: 'Close',
                secondary_action: () => {
                    d.hide();
                    resolve();
                }
            });
            d.show();
        });
    }

    async print_receipt(sale_result) {
        try {
            const result = await frappe.call({
                method: 'apple.apple.page.valueplus_pos.valueplus_pos.print_receipt',
                args: { invoice_name: sale_result.invoice }
            });

            if (result.message && result.message.success) {
                const receipt_data = result.message.receipt;
                const receipt_html = this.generate_receipt_html(receipt_data);
                
                const receipt_window = window.open('', '_blank', 'width=320,height=600');
                receipt_window.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Receipt - ${receipt_data.invoice_no}</title>
                        <style>
                            @media print {
                                @page { margin: 0; }
                                body { margin: 1cm; }
                            }
                            body { font-family: monospace; font-size: 12px; }
                        </style>
                    </head>
                    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
                        ${receipt_html}
                    </body>
                    </html>
                `);
                receipt_window.document.close();
                
                this.show_alert('Receipt sent to printer', 'green');
            } else {
                this.show_alert('Failed to generate receipt', 'orange');
            }
        } catch (error) {
            console.error('Print receipt error:', error);
            // Fallback to local receipt generation
            this.generate_local_receipt(sale_result);
        }
    }

    generate_receipt_html(receipt_data) {
        return `
            <div style="max-width: 80mm; margin: 0 auto; padding: 10px;">
                <div style="text-align: center; margin-bottom: 15px; border-bottom: 1px dashed #000; padding-bottom: 10px;">
                    <h2 style="margin: 5px 0; font-size: 16px;">${receipt_data.company_name}</h2>
                    <p style="margin: 5px 0; font-size: 11px;">SALES RECEIPT</p>
                </div>
                
                <div style="margin-bottom: 12px;">
                    <div style="display: flex; justify-content: space-between; margin: 4px 0;">
                        <span>Invoice:</span>
                        <span><strong>${receipt_data.invoice_no}</strong></span>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin: 4px 0;">
                        <span>Date:</span>
                        <span>${receipt_data.date} ${receipt_data.time}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin: 4px 0;">
                        <span>Cashier:</span>
                        <span>${this.userProfile.full_name}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin: 4px 0;">
                        <span>Customer:</span>
                        <span>${receipt_data.customer}</span>
                    </div>
                </div>
                
                <div style="border-top: 1px solid #000; border-bottom: 1px solid #000; padding: 8px 0; margin: 12px 0;">
                    <table style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr>
                                <th style="text-align: left; padding: 4px;">Item</th>
                                <th style="text-align: center; padding: 4px;">Qty</th>
                                <th style="text-align: right; padding: 4px;">Price</th>
                                <th style="text-align: right; padding: 4px;">Amt</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${receipt_data.items.map(item => `
                                <tr>
                                    <td style="padding: 4px;">${item.item_name}</td>
                                    <td style="text-align: center; padding: 4px;">${item.qty}</td>
                                    <td style="text-align: right; padding: 4px;">₦${this.format_currency(item.rate)}</td>
                                    <td style="text-align: right; padding: 4px;">₦${this.format_currency(item.amount)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                
                <div style="border-top: 2px solid #000; padding: 8px 0;">
                    <div style="display: flex; justify-content: space-between; margin: 4px 0;">
                        <span>Subtotal:</span>
                        <span>₦${this.format_currency(receipt_data.subtotal)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin: 4px 0;">
                        <span>Discount:</span>
                        <span>₦${this.format_currency(receipt_data.discount)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin: 4px 0;">
                        <span>Tax:</span>
                        <span>₦${this.format_currency(receipt_data.tax)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin: 8px 0; font-size: 14px; font-weight: bold;">
                        <span>GRAND TOTAL:</span>
                        <span>₦${this.format_currency(receipt_data.grand_total)}</span>
                    </div>
                </div>
                
                <div style="border-top: 1px solid #000; padding: 8px 0; margin-top: 12px;">
                    <div style="display: flex; justify-content: space-between; margin: 4px 0;">
                        <span>Payment:</span>
                        <span><strong>${receipt_data.payment_mode}</strong></span>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin: 4px 0;">
                        <span>Amount Received:</span>
                        <span>₦${this.format_currency(receipt_data.paid_amount)}</span>
                    </div>
                    ${receipt_data.change_amount > 0 ? `
                    <div style="display: flex; justify-content: space-between; margin: 4px 0; font-weight: bold;">
                        <span>Change:</span>
                        <span>₦${this.format_currency(receipt_data.change_amount)}</span>
                    </div>
                    ` : ''}
                </div>
                
                <div style="text-align: center; margin-top: 20px; padding-top: 12px; border-top: 2px dashed #000;">
                    <p style="margin: 8px 0;">Thank you for your business!</p>
                    <p style="margin: 4px 0; font-size: 10px;">Powered by ValuePlus POS</p>
                </div>
            </div>
        `;
    }

    generate_local_receipt(sale_result) {
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-NG');
        const timeStr = now.toLocaleTimeString('en-NG');
        
        const subtotal = this.cart.reduce((sum, item) => sum + item.amount, 0);
        const discountPercent = parseFloat($('#discount-input').val()) || 0;
        const discountAmount = (subtotal * discountPercent) / 100;
        
        const receipt_html = this.generate_receipt_html({
            invoice_no: sale_result.invoice,
            date: dateStr,
            time: timeStr,
            company_name: this.terminal.company_name,
            customer: this.customer ? this.customer.customer_name : 'Walk-In Customer',
            items: this.cart.map(item => ({
                item_name: item.item_name,
                qty: item.qty,
                rate: item.rate,
                amount: item.amount
            })),
            subtotal: subtotal,
            discount: discountAmount,
            tax: this.taxAmount,
            grand_total: sale_result.grand_total,
            payment_mode: this.selectedPaymentMode,
            paid_amount: sale_result.paid_amount,
            change_amount: sale_result.change_amount
        });
        
        const receipt_window = window.open('', '_blank', 'width=320,height=600');
        receipt_window.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Receipt - ${sale_result.invoice}</title>
                <style>
                    @media print {
                        @page { margin: 0; }
                        body { margin: 1cm; }
                    }
                    body { font-family: monospace; font-size: 12px; }
                </style>
            </head>
            <body onload="window.print(); setTimeout(() => window.close(), 1000);">
                ${receipt_html}
            </body>
            </html>
        `);
        receipt_window.document.close();
        
        this.show_alert('Receipt sent to printer', 'green');
    }

    async hold_sale() {
        if (this.cart.length === 0) {
            this.show_alert('Cart is empty', 'orange');
            return;
        }

        try {
            const transaction_data = {
                session: this.session.name,
                customer: this.customer,
                items: this.cart.map(item => ({
                    item_code: item.item_code,
                    item_name: item.item_name,
                    qty: item.qty,
                    rate: item.rate,
                    amount: item.amount,
                    is_vat_exempt: item.is_vat_exempt
                })),
                discount_type: 'Percentage',
                discount_value: parseFloat($('#discount-input').val()) || 0
            };

            const result = await frappe.call({
                method: 'apple.apple.page.valueplus_pos.valueplus_pos.hold_transaction',
                args: {
                    transaction_data: JSON.stringify(transaction_data),
                    hold_name: ''
                }
            });

            if (result.message && result.message.success) {
                this.show_alert(`Transaction held: ${result.message.hold_name}`, 'green');
                this.reset_pos();
                await this.load_held_transactions();
            }
        } catch (error) {
            console.error('Hold sale error:', error);
            this.show_alert('Failed to hold transaction', 'red');
        }
    }

    async load_held_transactions() {
        try {
            const result = await frappe.call({
                method: 'apple.apple.page.valueplus_pos.valueplus_pos.get_held_transactions',
                args: { session: this.session.name }
            });

            if (result.message && result.message.success) {
                this.heldTransactions = result.message.holds || [];
            }
        } catch (error) {
            console.error('Load held transactions error:', error);
        }
    }

    async recall_sale() {
        if (this.heldTransactions.length === 0) {
            await this.load_held_transactions();
        }

        if (this.heldTransactions.length === 0) {
            this.show_alert('No held transactions', 'orange');
            return;
        }

        const d = new frappe.ui.Dialog({
            title: '📋 Recall Transaction',
            size: 'large',
            fields: [{
                fieldtype: 'HTML',
                options: `
                    <div style="max-height: 400px; overflow-y: auto;">
                        ${this.heldTransactions.map(hold => `
                            <div class="held-sale-item" data-hold="${hold.hold_name}" 
                                 style="padding: 12px; border: 2px solid #ddd; margin: 8px 0; cursor: pointer; border-radius: 6px; transition: all 0.2s;">
                                <div style="display: flex; justify-content: space-between;">
                                    <div>
                                        <strong>🛒 ${hold.items_count} items</strong>
                                        <div style="font-size: 11px; color: #666; margin-top: 3px;">${hold.hold_name}</div>
                                        <div style="font-size: 11px; color: #666;">${new Date(hold.hold_time).toLocaleString()}</div>
                                    </div>
                                    <div style="font-size: 16px; font-weight: bold; color: #28a745;">
                                        ₦${this.format_currency(hold.total_amount)}
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `
            }]
        });
        
        d.show();
        
        d.$wrapper.find('.held-sale-item').on('click', async function() {
            const holdName = $(this).data('hold');
            try {
                const result = await frappe.call({
                    method: 'apple.apple.page.valueplus_pos.valueplus_pos.retrieve_hold',
                    args: { hold_name: holdName }
                });

                if (result.message && result.message.success) {
                    const data = result.message.transaction_data;
                    this.cart = data.items || [];
                    this.customer = data.customer;
                    $('#discount-input').val(data.discount_value || 0);
                    if (this.customer) this.set_customer(this.customer);
                    this.update_cart_display();
                    await this.load_held_transactions();
                    d.hide();
                    this.show_alert('Transaction recalled', 'green');
                }
            } catch (error) {
                console.error('Retrieve hold error:', error);
                this.show_alert('Failed to retrieve transaction', 'red');
            }
        }.bind(this));
    }

    async manage_session() {
        const sessionResult = await frappe.call({
            method: 'apple.apple.page.valueplus_pos.valueplus_pos.get_session_report',
            args: { session_name: this.session.name }
        });

        if (sessionResult.message && sessionResult.message.success) {
            const session = sessionResult.message.session;
            
            const d = new frappe.ui.Dialog({
                title: 'Session Management',
                size: 'extra-large',
                fields: [
                    {
                        fieldtype: 'HTML',
                        fieldname: 'session_info',
                        options: `
                            <div style="padding: 15px; background: #f8f9fa; border-radius: 8px;">
                                <h4>Current Session Details</h4>
                                <div style="margin-top: 12px; display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                                    <div>
                                        <p><strong>Session:</strong> ${session.name}</p>
                                        <p><strong>Terminal:</strong> ${session.terminal}</p>
                                        <p><strong>User:</strong> ${session.user}</p>
                                        <p><strong>Opening Time:</strong> ${new Date(session.opening_time).toLocaleString()}</p>
                                    </div>
                                    <div>
                                        <p><strong>Opening Cash:</strong> ₦${this.format_currency(session.opening_cash)}</p>
                                        <p><strong>Total Transactions:</strong> ${session.total_transactions || 0}</p>
                                        <p><strong>Total Sales:</strong> ₦${this.format_currency(session.total_amount || 0)}</p>
                                        <p><strong>Status:</strong> <span style="color: green;">● Active</span></p>
                                    </div>
                                </div>
                                <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #ddd;">
                                    <h5>Payment Summary</h5>
                                    <table style="width: 100%; margin-top: 10px;">
                                        <thead>
                                            <tr style="background: #e9ecef;">
                                                <th style="padding: 8px; text-align: left;">Mode</th>
                                                <th style="padding: 8px; text-align: right;">Opening</th>
                                                <th style="padding: 8px; text-align: right;">Collected</th>
                                                <th style="padding: 8px; text-align: right;">Expected</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            ${session.payment_summary.map(p => `
                                                <tr>
                                                    <td style="padding: 8px;">${p.mode}</td>
                                                    <td style="padding: 8px; text-align: right;">₦${this.format_currency(p.opening)}</td>
                                                    <td style="padding: 8px; text-align: right;">₦${this.format_currency(p.collected)}</td>
                                                    <td style="padding: 8px; text-align: right;">₦${this.format_currency(p.expected)}</td>
                                                </tr>
                                            `).join('')}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        `
                    },
                    {
                        fieldtype: 'Section Break'
                    },
                    {
                        fieldtype: 'Currency',
                        label: 'Closing Cash Balance',
                        fieldname: 'closing_cash',
                        reqd: 1,
                        description: 'Enter the actual cash count at session close'
                    },
                    {
                        fieldtype: 'HTML',
                        fieldname: 'payment_counts',
                        options: `
                            <div style="margin-top: 15px;">
                                <h5>Enter Actual Amounts for All Payment Methods</h5>
                                <div id="payment-counts-container">
                                    ${session.payment_summary.map(p => p.mode === 'Cash' ? '' : `
                                        <div style="display: flex; justify-content: space-between; align-items: center; margin: 10px 0;">
                                            <label style="flex: 1;"><strong>${p.mode}:</strong></label>
                                            <input type="number" 
                                                   class="payment-count-input" 
                                                   data-mode="${p.mode}"
                                                   value="${p.expected}"
                                                   style="width: 200px; padding: 5px; border: 1px solid #ddd; border-radius: 4px;"
                                                   step="0.01">
                                            <span style="margin-left: 10px; color: #666;">Expected: ₦${this.format_currency(p.expected)}</span>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        `
                    }
                ],
                primary_action_label: 'Close Session',
                primary_action: async (values) => {
                    const paymentCounts = { Cash: values.closing_cash };
                    d.$wrapper.find('.payment-count-input').each(function() {
                        const mode = $(this).data('mode');
                        const amount = parseFloat($(this).val()) || 0;
                        paymentCounts[mode] = amount;
                    });

                    try {
                        const result = await frappe.call({
                            method: 'apple.apple.page.valueplus_pos.valueplus_pos.close_pos_session',
                            args: {
                                session_name: this.session.name,
                                closing_cash: values.closing_cash,
                                payment_counts: JSON.stringify(paymentCounts)
                            }
                        });

                        if (result.message && result.message.success) {
                            this.show_alert('Session closed successfully', 'green');
                            this.session = null;
                            d.hide();
                            this.show_pin_login();
                        } else {
                            this.show_alert(result.message.error || 'Failed to close session', 'red');
                        }
                    } catch (error) {
                        console.error('Close session error:', error);
                        this.show_alert('Failed to close session', 'red');
                    }
                }.bind(this)
            });
            d.show();
        }
    }

    async show_reports() {
        const result = await frappe.call({
            method: 'apple.apple.page.valueplus_pos.valueplus_pos.get_daily_summary',
            args: { 
                terminal: this.terminal.name,
                date: frappe.datetime.nowdate()
            }
        });

        if (result.message && result.message.success) {
            const summary = result.message.summary;
            
            const d = new frappe.ui.Dialog({
                title: 'Daily Sales Report',
                size: 'large',
                fields: [{
                    fieldtype: 'HTML',
                    options: `
                        <div style="padding: 20px;">
                            <div style="text-align: center; margin-bottom: 20px;">
                                <h3>Daily Sales Report</h3>
                                <p>${result.message.date}</p>
                            </div>
                            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 20px;">
                                <div style="text-align: center; padding: 15px; background: #f8f9fa; border-radius: 8px;">
                                    <h2 style="margin: 0; color: #667eea;">${summary.total_transactions || 0}</h2>
                                    <p style="margin: 5px 0;">Total Transactions</p>
                                </div>
                                <div style="text-align: center; padding: 15px; background: #f8f9fa; border-radius: 8px;">
                                    <h2 style="margin: 0; color: #28a745;">₦${this.format_currency(summary.total_sales || 0)}</h2>
                                    <p style="margin: 5px 0;">Total Sales</p>
                                </div>
                                <div style="text-align: center; padding: 15px; background: #f8f9fa; border-radius: 8px;">
                                    <h2 style="margin: 0; color: #17a2b8;">₦${this.format_currency(summary.average_transaction || 0)}</h2>
                                    <p style="margin: 5px 0;">Average Transaction</p>
                                </div>
                            </div>
                            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px;">
                                <div style="padding: 10px; background: #fff3cd; border-radius: 8px;">
                                    <strong>Total Tax:</strong> ₦${this.format_currency(summary.total_tax || 0)}
                                </div>
                                <div style="padding: 10px; background: #d1ecf1; border-radius: 8px;">
                                    <strong>Total Discount:</strong> ₦${this.format_currency(summary.total_discount || 0)}
                                </div>
                                <div style="padding: 10px; background: #f8d7da; border-radius: 8px;">
                                    <strong>Returns:</strong> ${summary.returns_count || 0} (₦${this.format_currency(summary.returns_amount || 0)})
                                </div>
                            </div>
                        </div>
                    `
                }]
            });
            d.show();
        }
    }

    reset_pos() {
        this.cart = [];
        this.clear_customer();
        $('#discount-input').val('0');
        $('#amount-received').val('');
        $('#change-display').hide();
        this.selectedPaymentMode = 'Cash';
        $('.payment-btn').removeClass('active');
        $('.payment-btn[data-mode="Cash"]').addClass('active');
        this.update_cart_display();
    }

    bind_events() {
        const me = this;
        
        // Product search
        let searchTimeout;
        $(document).on('input', '#product-search', function() {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => me.search_products(), 300);
        });
        
        // Category filter
        $(document).on('click', '.category-chip', async function() {
            $('.category-chip').removeClass('active');
            $(this).addClass('active');
            await me.load_products();
        });
        
        // Add to cart
        $(document).on('click', '.product-card:not(.out-of-stock)', function() {
            const item_code = $(this).data('item-code');
            const item_name = $(this).data('item-name');
            const price = parseFloat($(this).data('price'));
            const is_vat_exempt = $(this).data('vat-exempt');
            const stock = parseInt($(this).data('stock'));
            
            me.add_to_cart(item_code, item_name, price, is_vat_exempt, stock);
        });
        
        // Customer management
        $(document).on('click', '#search-customer-btn', () => me.search_customer());
        $(document).on('keypress', '#customer-search', function(e) { 
            if (e.which === 13) me.search_customer(); 
        });
        $(document).on('click', '#new-customer-btn', () => me.create_new_customer());
        $(document).on('click', '#clear-customer-btn', () => me.clear_customer());
        
        // Cart controls
        $(document).on('click', '.qty-btn.minus', function() { 
            me.update_item_qty($(this).data('idx'), me.cart[$(this).data('idx')].qty - 1); 
        });
        $(document).on('click', '.qty-btn.plus', function() { 
            me.update_item_qty($(this).data('idx'), me.cart[$(this).data('idx')].qty + 1); 
        });
        $(document).on('input', '.qty-value', function() { 
            me.update_item_qty($(this).data('idx'), parseFloat($(this).val()) || 0); 
        });
        $(document).on('click', '.remove-btn', function() { 
            if (me.userProfile.permissions.can_delete_items) {
                me.cart.splice($(this).data('idx'), 1); 
                me.update_cart_display();
            }
        });
        $(document).on('click', '#clear-cart-btn', () => me.clear_cart());
        
        // Totals calculation
        $(document).on('input', '#discount-input', () => me.calculate_totals());
        $(document).on('input', '#amount-received', () => me.calculate_change());
        
        // Quick amounts
        $(document).on('click', '.quick-amt', function() {
            $('#amount-received').val($(this).data('amount'));
            me.calculate_change();
        });
        
        // Payment modes
        $(document).on('click', '.payment-btn', function() {
            $('.payment-btn').removeClass('active');
            $(this).addClass('active');
            me.selectedPaymentMode = $(this).data('mode');
            me.calculate_change();
        });
        
        // Action buttons
        $(document).on('click', '#hold-btn', () => me.hold_sale());
        $(document).on('click', '#recall-btn', () => me.recall_sale());
        $(document).on('click', '#complete-sale-btn', () => me.complete_sale());
        
        // Management buttons
        $(document).on('click', '#session-btn', () => me.manage_session());
        $(document).on('click', '#reports-btn', () => me.show_reports());
        $(document).on('click', '#logout-btn', () => me.show_pin_login());
    }

    format_currency(amount) {
        return parseFloat(amount || 0).toLocaleString('en-NG', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    show_alert(message, color) {
        frappe.show_alert({
            message: message,
            indicator: color
        }, 3);
    }

    apply_login_styling() {
        if ($('#valueplus-pos-login-styles').length) return;
        $('head').append(`
            <style id="valueplus-pos-login-styles">
                .valueplus-pos-login {
                    min-height: 100vh;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                }
                .login-container {
                    background: white;
                    padding: 40px;
                    border-radius: 16px;
                    box-shadow: 0 10px 40px rgba(0,0,0,0.2);
                    max-width: 400px;
                    width: 90%;
                }
                .login-header {
                    text-align: center;
                    margin-bottom: 30px;
                }
                .login-icon {
                    font-size: 60px;
                    margin-bottom: 15px;
                }
                .login-header h2 {
                    margin: 10px 0;
                    color: #333;
                }
                .login-header p {
                    color: #666;
                    margin: 5px 0;
                }
                .login-form {
                    display: flex;
                    flex-direction: column;
                    gap: 15px;
                }
                .pin-input {
                    padding: 15px;
                    font-size: 24px;
                    text-align: center;
                    border: 2px solid #ddd;
                    border-radius: 8px;
                    letter-spacing: 8px;
                }
                .pin-input:focus {
                    outline: none;
                    border-color: #667eea;
                }
                .login-footer {
                    text-align: center;
                    margin-top: 20px;
                    color: #999;
                    font-size: 12px;
                }
            </style>
        `);
    }

    apply_selection_styling() {
        if ($('#valueplus-terminal-selection-styles').length) return;
        $('head').append(`
            <style id="valueplus-terminal-selection-styles">
                .terminal-selection {
                    min-height: 100vh;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    padding: 20px;
                }
                .selection-header {
                    background: white;
                    padding: 20px;
                    border-radius: 8px;
                    margin-bottom: 20px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }
                .selection-header h2 {
                    margin: 0;
                    color: #333;
                }
                .selection-header p {
                    margin: 5px 0 0 0;
                    color: #666;
                }
                .terminals-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
                    gap: 20px;
                }
                .terminal-card {
                    background: white;
                    padding: 20px;
                    border-radius: 8px;
                    cursor: pointer;
                    transition: all 0.3s;
                    border: 2px solid transparent;
                }
                .terminal-card:hover {
                    transform: translateY(-5px);
                    box-shadow: 0 10px 30px rgba(0,0,0,0.2);
                    border-color: #667eea;
                }
                .terminal-card.inactive {
                    opacity: 0.5;
                    cursor: not-allowed;
                }
                .terminal-icon {
                    font-size: 48px;
                    text-align: center;
                    margin-bottom: 15px;
                }
                .terminal-card h3 {
                    margin: 10px 0;
                    color: #333;
                    text-align: center;
                }
                .terminal-code {
                    text-align: center;
                    color: #666;
                    font-size: 14px;
                    margin-bottom: 15px;
                }
                .terminal-info {
                    margin-top: 15px;
                    padding-top: 15px;
                    border-top: 1px solid #eee;
                    font-size: 14px;
                }
                .terminal-info div {
                    margin: 5px 0;
                    color: #666;
                }
                .terminal-status {
                    text-align: center;
                    margin-top: 10px;
                    padding: 5px 10px;
                    border-radius: 20px;
                    font-size: 12px;
                    font-weight: bold;
                }
                .terminal-status.active {
                    background: #d4edda;
                    color: #155724;
                }
                .terminal-status.inactive {
                    background: #f8d7da;
                    color: #721c24;
                }
            </style>
        `);
    }

    apply_styling() {
        if ($('#valueplus-pos-styles').length) return;
        $('head').append(`
            <style id="valueplus-pos-styles">
                * { box-sizing: border-box; }
                .valueplus-pos-system {
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    min-height: 100vh;
                    padding: 8px;
                }
                .pos-header {
                    background: white;
                    padding: 10px 15px;
                    border-radius: 8px;
                    margin-bottom: 8px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.1);
                }
                .header-left { display: flex; align-items: center; gap: 12px; }
                .company-logo { max-height: 40px; }
                .title h3 { margin: 0; font-size: 18px; color: #333; }
                .title small { color: #666; font-size: 12px; }
                .header-center .terminal-info { text-align: center; }
                .header-center .terminal-info strong { display: block; color: #333; }
                .header-center .terminal-info small { color: #666; font-size: 11px; }
                .pos-main {
                    display: grid;
                    grid-template-columns: 1fr 420px;
                    gap: 8px;
                    height: calc(100vh - 80px);
                }
                .products-section, .checkout-section {
                    background: white;
                    border-radius: 8px;
                    padding: 12px;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.1);
                    display: flex;
                    flex-direction: column;
                }
                .products-header {
                    margin-bottom: 10px;
                }
                .products-header h4 {
                    margin: 0 0 8px 0;
                    font-size: 14px;
                    color: #333;
                }
                .search-bar { margin-bottom: 8px; }
                .search-input, .search-input-sm {
                    width: 100%;
                    padding: 8px 12px;
                    border: 2px solid #ddd;
                    border-radius: 6px;
                    font-size: 13px;
                }
                .search-input:focus, .search-input-sm:focus {
                    outline: none;
                    border-color: #667eea;
                }
                .categories-strip {
                    display: flex;
                    gap: 6px;
                    overflow-x: auto;
                    padding: 8px 0;
                }
                .category-chip {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    padding: 6px 10px;
                    border: 2px solid #e9ecef;
                    border-radius: 16px;
                    background: white;
                    cursor: pointer;
                    transition: all 0.2s;
                    white-space: nowrap;
                    font-size: 11px;
                }
                .category-chip.active {
                    background: #667eea;
                    color: white;
                    border-color: #667eea;
                }
                .products-grid {
                    flex: 1;
                    overflow-y: auto;
                    display: grid;
                    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
                    gap: 8px;
                    padding: 4px;
                }
                .product-card {
                    background: #f8f9fa;
                    border: 2px solid #e9ecef;
                    border-radius: 8px;
                    padding: 10px;
                    cursor: pointer;
                    transition: all 0.2s;
                    text-align: center;
                }
                .product-card:hover {
                    border-color: #667eea;
                    transform: translateY(-2px);
                    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
                }
                .product-card.out-of-stock {
                    opacity: 0.6;
                    cursor: not-allowed;
                }
                .product-card.vat-exempt {
                    background: linear-gradient(135deg, #d1ecf1 0%, #bee5eb 100%);
                    border-color: #17a2b8;
                }
                .product-icon { font-size: 28px; margin-bottom: 6px; }
                .product-name { font-weight: 600; font-size: 11px; margin: 4px 0; color: #333; line-height: 1.2; }
                .product-price { font-size: 12px; font-weight: 700; color: #28a745; margin: 2px 0; }
                .product-stock { font-size: 9px; color: #666; margin: 2px 0; }
                .vat-badge {
                    font-size: 8px;
                    background: #17a2b8;
                    color: white;
                    padding: 2px 5px;
                    border-radius: 8px;
                    margin-top: 3px;
                    display: inline-block;
                    font-weight: 600;
                }
                
                .checkout-section { gap: 10px; }
                .customer-section, .cart-section, .payment-section {
                    border: 2px solid #e9ecef;
                    border-radius: 8px;
                    padding: 10px;
                }
                .section-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 8px;
                }
                .section-header h4 { margin: 0; font-size: 14px; color: #333; }
                .badge {
                    background: #dc3545;
                    color: white;
                    padding: 2px 6px;
                    border-radius: 10px;
                    font-size: 10px;
                    font-weight: 600;
                }
                .customer-search-wrapper {
                    display: flex;
                    gap: 6px;
                    margin-bottom: 8px;
                }
                .customer-display { min-height: 35px; margin-bottom: 8px; }
                .walk-in-customer, .selected-customer {
                    padding: 8px;
                    background: #e7f3ff;
                    border: 1px solid #b3d7ff;
                    border-radius: 5px;
                    font-size: 12px;
                }
                .selected-customer strong { color: #007bff; }
                .customer-actions {
                    display: flex;
                    gap: 6px;
                }
                .cart-items {
                    flex: 1;
                    overflow-y: auto;
                    max-height: 220px;
                    margin-bottom: 8px;
                }
                .empty-cart {
                    text-align: center;
                    padding: 30px 15px;
                    color: #999;
                }
                .empty-icon { font-size: 40px; opacity: 0.5; margin-bottom: 8px; }
                .cart-item {
                    display: flex;
                    justify-content: space-between;
                    padding: 8px;
                    border: 1px solid #e9ecef;
                    border-radius: 6px;
                    margin-bottom: 6px;
                    transition: all 0.2s;
                }
                .cart-item:hover {
                    border-color: #667eea;
                    box-shadow: 0 2px 6px rgba(102, 126, 234, 0.2);
                }
                .cart-item.vat-exempt {
                    background: #f0f9ff;
                    border-color: #b3d7ff;
                }
                .item-details { flex: 1; }
                .item-name { font-weight: 600; font-size: 12px; color: #333; }
                .item-price { font-size: 10px; color: #28a745; margin-top: 2px; }
                .item-actions {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }
                .qty-control {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                }
                .qty-btn {
                    width: 22px;
                    height: 22px;
                    border: 1px solid #ddd;
                    background: white;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: 13px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: all 0.2s;
                }
                .qty-btn:hover {
                    background: #667eea;
                    color: white;
                    border-color: #667eea;
                }
                .qty-value {
                    width: 45px;
                    padding: 3px;
                    text-align: center;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    font-size: 12px;
                }
                .item-total {
                    font-weight: 700;
                    font-size: 13px;
                    color: #28a745;
                    min-width: 70px;
                    text-align: right;
                }
                .remove-btn {
                    background: none;
                    border: none;
                    cursor: pointer;
                    font-size: 16px;
                    transition: all 0.2s;
                    color: #dc3545;
                }
                .remove-btn:hover { transform: scale(1.2); }
                .cart-totals {
                    border-top: 2px solid #e9ecef;
                    padding-top: 8px;
                }
                .total-row {
                    display: flex;
                    justify-content: space-between;
                    padding: 4px 0;
                    font-size: 12px;
                }
                .discount-row {
                    align-items: center;
                }
                .discount-field {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    width: 100%;
                }
                .discount-field input {
                    width: 45px;
                    padding: 2px 4px;
                    border: 1px solid #ddd;
                    border-radius: 3px;
                    text-align: center;
                    font-size: 11px;
                }
                .total-row.grand-total {
                    border-top: 2px solid #28a745;
                    margin-top: 6px;
                    padding-top: 8px;
                    font-size: 16px;
                    font-weight: 700;
                    color: #28a745;
                }
                .payment-modes {
                    display: grid;
                    grid-template-columns: repeat(2, 1fr);
                    gap: 6px;
                    margin-bottom: 10px;
                }
                .payment-btn {
                    padding: 10px;
                    border: 2px solid #ddd;
                    background: white;
                    border-radius: 6px;
                    cursor: pointer;
                    font-size: 11px;
                    font-weight: 600;
                    transition: all 0.2s;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 4px;
                }
                .payment-btn span:first-child {
                    font-size: 16px;
                }
                .payment-btn:hover { border-color: #667eea; }
                .payment-btn.active {
                    background: #667eea;
                    color: white;
                    border-color: #667eea;
                    transform: scale(1.05);
                }
                .amount-input {
                    width: 100%;
                    padding: 10px;
                    border: 2px solid #ddd;
                    border-radius: 6px;
                    font-size: 14px;
                    font-weight: 600;
                    text-align: center;
                    margin-bottom: 8px;
                }
                .quick-amounts {
                    display: grid;
                    grid-template-columns: repeat(3, 1fr);
                    gap: 4px;
                    margin-bottom: 8px;
                }
                .quick-amt {
                    padding: 6px 3px;
                    border: 1px solid #ddd;
                    background: #f8f9fa;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: 10px;
                    font-weight: 600;
                    transition: all 0.2s;
                }
                .quick-amt:hover {
                    background: #667eea;
                    color: white;
                    border-color: #667eea;
                    transform: translateY(-1px);
                }
                .change-display {
                    padding: 8px;
                    border-radius: 6px;
                    font-size: 12px;
                    font-weight: 600;
                    margin-top: 8px;
                }
                .change-positive {
                    background: #d4edda;
                    color: #155724;
                    padding: 8px;
                    border-radius: 5px;
                }
                .change-negative {
                    background: #f8d7da;
                    color: #721c24;
                    padding: 8px;
                    border-radius: 5px;
                }
                .action-buttons {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 6px;
                    margin-top: 10px;
                }
                .btn {
                    padding: 10px 16px;
                    border: none;
                    border-radius: 6px;
                    cursor: pointer;
                    font-size: 11px;
                    font-weight: 600;
                    transition: all 0.2s;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 4px;
                }
                .btn span {
                    font-size: 14px;
                }
                .btn:hover {
                    transform: translateY(-1px);
                    box-shadow: 0 3px 10px rgba(0,0,0,0.15);
                }
                .btn-xs { padding: 5px 10px; font-size: 10px; }
                .btn-sm { padding: 7px 14px; font-size: 11px; }
                .btn-lg { padding: 12px 20px; font-size: 12px; grid-column: span 2; }
                .btn-primary { background: #007bff; color: white; }
                .btn-success { background: #28a745; color: white; }
                .btn-danger { background: #dc3545; color: white; }
                .btn-warning { background: #ffc107; color: #000; }
                .btn-info { background: #17a2b8; color: white; }
                .btn-secondary { background: #6c757d; color: white; }
                .empty-state, .loading, .error-state {
                    text-align: center;
                    padding: 50px 15px;
                    color: #999;
                    font-size: 13px;
                }
                .loading { color: #667eea; }
                .error-state { color: #dc3545; }
                ::-webkit-scrollbar { width: 5px; }
                ::-webkit-scrollbar-track { background: #f1f1f1; }
                ::-webkit-scrollbar-thumb { background: #888; border-radius: 3px; }
                ::-webkit-scrollbar-thumb:hover { background: #555; }
            </style>
        `);
    }
}

console.log('💼 ValuePlus POS - Enhanced UI Version Initialized!');