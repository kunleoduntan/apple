// ═══════════════════════════════════════════════════════════
// 🍎 APPLE POS - TANK CONNECTION ENHANCED
// Shows connection source · Validates stock · Better UX
// ═══════════════════════════════════════════════════════════

frappe.pages['apple-pos'].on_page_load = function(wrapper) {
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: '🍎 Apple POS',
        single_column: true
    });
    
    new ApplePOS(page);
}

class ApplePOS {
    constructor(page) {
        this.page = page;
        this.wrapper = $(this.page.body);
        this.station = null;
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
        this.pumpConnectionCache = {}; // Cache pump connection details
        
        this.setup();
    }
    
    setup() {
        this.render_interface();
        this.bind_events();
        this.apply_styling();
        this.load_stations();
        this.restore_session();
    }

    render_interface() {
        this.wrapper.html(`
            <div class="apple-pos-system">
                <!-- Header -->
                <div class="pos-header">
                    <div class="header-left">
                        <img src="" id="company-logo" class="company-logo" style="display:none;">
                        <div class="title">
                            <h3 id="company-name">Apple POS</h3>
                            <small>${this.get_greeting()}</small>
                        </div>
                    </div>
                    
                    <div class="header-center">
                        <select class="station-select" id="station-select">
                            <option value="">Select Station</option>
                        </select>
                    </div>
                    
                    <div class="header-right">
                        <button class="btn btn-warning btn-sm" id="diagnostic-btn">
                            <span>🔍</span> Diagnose
                        </button>
                        <button class="btn btn-info btn-sm" id="print-last-btn" style="display:none;">
                            <span>🖨️</span> Reprint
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
                                <input type="text" id="product-search" placeholder="🔍 Search products..." class="search-input">
                            </div>
                        </div>
                        
                        <div class="products-grid" id="products-grid">
                            <div class="empty-state">
                                <div class="empty-icon">📦</div>
                                <p>Select a station to load products</p>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Right: Cart & Checkout -->
                    <div class="checkout-section">
                        <!-- Customer -->
                        <div class="customer-section">
                            <div class="customer-search-wrapper">
                                <input type="text" id="customer-search" placeholder="Search customer..." class="search-input-sm">
                                <button class="btn btn-sm btn-primary" id="search-customer-btn">
                                    <span>🔍</span> Search
                                </button>
                            </div>
                            <div class="customer-display" id="customer-display">
                                <div class="walk-in-customer">Walk-In Customer</div>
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
                                <div class="total-row">
                                    <span>Discount:</span>
                                    <div class="discount-field">
                                        <input type="number" id="discount-input" value="0" min="0" max="100" step="0.01">
                                        <span>%</span>
                                        <span id="discount-amount">(₦0.00)</span>
                                    </div>
                                </div>
                                <div class="total-row">
                                    <span>VAT (<span id="vat-rate">7.5</span>%):</span>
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
                            <div class="payment-modes">
                                <button class="payment-btn active" data-mode="Cash">
                                    <span>💵</span> Cash
                                </button>
                                <button class="payment-btn" data-mode="Card">
                                    <span>💳</span> Card
                                </button>
                                <button class="payment-btn" data-mode="Transfer">
                                    <span>🏦</span> Transfer
                                </button>
                                <button class="payment-btn" data-mode="Credit">
                                    <span>📝</span> Credit
                                </button>
                            </div>
                            
                            <div class="payment-amount">
                                <input type="number" id="amount-received" placeholder="Amount Received" class="amount-input" step="0.01">
                                <div class="quick-amounts">
                                    <button class="quick-amt" data-amount="500">500</button>
                                    <button class="quick-amt" data-amount="1000">1K</button>
                                    <button class="quick-amt" data-amount="2000">2K</button>
                                    <button class="quick-amt" data-amount="5000">5K</button>
                                    <button class="quick-amt" data-amount="10000">10K</button>
                                    <button class="quick-amt" data-amount="20000">20K</button>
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
                                <button class="btn btn-danger btn-sm" id="cancel-btn">
                                    <span>❌</span> Cancel
                                </button>
                                <button class="btn btn-success btn-lg" id="complete-sale-btn">
                                    <span>✅</span> Complete Sale
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `);
    }

    get_greeting() {
        const hour = new Date().getHours();
        let greeting = 'Good Evening';
        if (hour < 12) greeting = 'Good Morning';
        else if (hour < 17) greeting = 'Good Afternoon';
        return `${greeting}, ${this.currentUser}`;
    }

    load_stations() {
        frappe.call({
            method: 'apple.apple.page.apple_pos.apple_pos.get_all_stations',
            callback: (r) => {
                if (r.message && Array.isArray(r.message) && r.message.length > 0) {
                    let html = '<option value="">Select Station</option>';
                    r.message.forEach(s => {
                        html += `<option value="${s.name}" data-company="${s.company}">${s.station_name || s.name}</option>`;
                    });
                    $('#station-select').html(html);
                    frappe.show_alert({message: `${r.message.length} station(s) loaded`, indicator: 'green'});
                } else {
                    $('#station-select').html('<option value="">No stations available</option>');
                    frappe.show_alert({message: 'No stations found', indicator: 'orange'});
                }
            }
        });
    }

    run_diagnostics() {
        const d = new frappe.ui.Dialog({
            title: '🔍 System Diagnostics',
            size: 'large',
            fields: [{
                fieldtype: 'HTML',
                options: '<div id="diagnostic-results"><p>Running diagnostics...</p></div>'
            }]
        });
        d.show();
        
        frappe.call({
            method: 'apple.apple.page.apple_pos.apple_pos.test_connection',
            callback: (r) => {
                if (r.message && r.message.success) {
                    this.add_diagnostic_result('✅ API Connection', 'Working', 'green');
                } else {
                    this.add_diagnostic_result('❌ API Connection', 'Failed', 'red');
                }
                this.get_diagnostic_details();
            }
        });
    }

    get_diagnostic_details() {
        frappe.call({
            method: 'apple.apple.page.apple_pos.apple_pos.get_diagnostic_info',
            callback: (r) => {
                if (r.message) {
                    const info = r.message;
                    if (info.stations_exist) {
                        this.add_diagnostic_result('📍 Stations', `${info.station_count} found`, info.station_count > 0 ? 'green' : 'orange');
                    } else {
                        this.add_diagnostic_result('❌ Stations', 'Not found', 'red');
                    }
                    this.add_diagnostic_result('📦 Products', `${info.items_with_prices} with prices`, info.items_with_prices > 0 ? 'green' : 'orange');
                    this.add_diagnostic_result('👥 Customers', `${info.customers_count} found`, info.customers_count > 0 ? 'green' : 'orange');
                    this.add_diagnostic_result('🔗 Tank Connections', `${info.tank_connections || 0} configured`, info.tank_connections > 0 ? 'green' : 'orange');
                }
            }
        });
    }

    add_diagnostic_result(label, value, color) {
        const colors = {green: '#28a745', orange: '#ffc107', red: '#dc3545'};
        $('#diagnostic-results').append(`
            <div style="padding:8px; border-left:4px solid ${colors[color]}; margin:8px 0; background:#f8f9fa;">
                <strong>${label}:</strong> ${value}
            </div>
        `);
    }

    on_station_change(station) {
        this.station = station;
        const selectedOption = $('#station-select').find(':selected');
        this.company = selectedOption.data('company');
        
        if (station) {
            localStorage.setItem('apple_pos_station', station);
            this.pumpConnectionCache = {}; // Clear cache on station change
            this.load_company_data();
            this.load_products();
        }
    }

    load_company_data() {
        if (!this.company) return;
        
        frappe.call({
            method: 'frappe.client.get',
            args: { doctype: 'Company', name: this.company },
            callback: (r) => {
                if (r.message) {
                    this.companyData = r.message;
                    $('#company-name').text(r.message.company_name || r.message.name);
                    if (r.message.company_logo) {
                        $('#company-logo').attr('src', r.message.company_logo).show();
                    }
                    if (r.message.default_vat_rate) {
                        this.vatRate = parseFloat(r.message.default_vat_rate);
                        $('#vat-rate').text(this.vatRate);
                    }
                }
            }
        });
    }

    load_products() {
        $('#products-grid').html('<div class="loading">⏳ Loading...</div>');
        
        frappe.call({
            method: 'apple.apple.page.apple_pos.apple_pos.get_products',
            args: { station: this.station, company: this.company },
            callback: (r) => {
                if (r.message && Array.isArray(r.message) && r.message.length > 0) {
                    this.allProducts = r.message;
                    this.render_products(r.message);
                    frappe.show_alert({message: `${r.message.length} products loaded`, indicator: 'green'});
                } else {
                    $('#products-grid').html('<div class="empty-state"><div class="empty-icon">📦</div><p>No products found</p></div>');
                }
            }
        });
    }

    render_products(products) {
        if (!products || products.length === 0) {
            $('#products-grid').html('<div class="empty-state"><div class="empty-icon">📦</div><p>No products</p></div>');
            return;
        }

        let html = products.map(p => {
            const isFuel = p.is_fuel || (p.pumps && p.pumps.length > 0);
            const icon = isFuel ? '⛽' : '📦';
            const isVatExempt = p.vat_exempt === 1 || p.vat_exempt === true;
            
            let cssClass = isFuel ? 'product-card fuel' : 'product-card';
            if (isVatExempt && !isFuel) cssClass += ' vat-exempt';
            
            const vatBadge = isVatExempt ? '<div class="vat-badge">VAT Free</div>' : '';
            
            // Add connection source badges for pumps
            let pumpOptionsHtml = '';
            if (isFuel && p.pumps && p.pumps.length > 0) {
                pumpOptionsHtml = `<select class="pump-selector" data-item="${p.item_code}" onclick="event.stopPropagation()">
                    <option value="">Select Pump</option>`;
                p.pumps.forEach(pump => {
                    const sourceBadge = pump.connection_source === 'tank_connection' ? '📊' : '🔗';
                    const sourceTitle = pump.connection_source === 'tank_connection' ? 'Tank Connection' : 'Direct Link';
                    pumpOptionsHtml += `<option value="${pump.name}" title="${sourceTitle}">${sourceBadge} ${pump.pump_number}</option>`;
                });
                pumpOptionsHtml += '</select>';
            }
            
            return `
                <div class="${cssClass}" 
                     data-item="${p.item_code}" 
                     data-price="${p.price}" 
                     data-name="${p.item_name}" 
                     data-is-fuel="${isFuel}"
                     data-vat-exempt="${isVatExempt}">
                    <div class="product-icon">${icon}</div>
                    <div class="product-name">${p.item_name}</div>
                    <div class="product-price">₦${this.format_currency(p.price)}</div>
                    ${vatBadge}
                    ${pumpOptionsHtml}
                </div>
            `;
        }).join('');
        
        $('#products-grid').html(html);
        
        // Bind pump selector change event
        $('.pump-selector').on('change', (e) => {
            e.stopPropagation();
            const pump = $(e.target).val();
            if (pump) {
                this.show_pump_connection_info(pump);
            }
        });
    }

    show_pump_connection_info(pump) {
        // Check cache first
        if (this.pumpConnectionCache[pump]) {
            this.display_connection_dialog(this.pumpConnectionCache[pump]);
            return;
        }
        
        frappe.call({
            method: 'apple.apple.page.apple_pos.apple_pos.get_pump_details',
            args: { pump_name: pump, station: this.station },
            callback: (r) => {
                if (r.message && r.message.success) {
                    this.pumpConnectionCache[pump] = r.message; // Cache it
                    this.display_connection_dialog(r.message);
                } else {
                    frappe.msgprint({
                        title: 'Connection Error',
                        message: r.message?.error || 'Failed to load pump connection',
                        indicator: 'red'
                    });
                }
            }
        });
    }

    display_connection_dialog(conn) {
        const sourceBadge = conn.source === 'tank_connection'
            ? '<span class="conn-badge tank-conn">📊 TANK CONNECTION</span>'
            : '<span class="conn-badge direct-conn">🔗 DIRECT LINKAGE</span>';
        
        const lowTank = conn.tank_volume < 500;
        const lowWarehouse = conn.warehouse_stock < 500;
        
        const d = new frappe.ui.Dialog({
            title: '⛽ Pump Connection Details',
            fields: [{
                fieldtype: 'HTML',
                options: `
                    <div class="connection-info">
                        <div style="text-align: center; margin-bottom: 15px;">
                            ${sourceBadge}
                        </div>
                        
                        <div class="info-grid">
                            <div class="info-row">
                                <span class="label">Pump:</span>
                                <span class="value">${conn.pump_number || conn.pump}</span>
                            </div>
                            <div class="info-row">
                                <span class="label">Tank:</span>
                                <span class="value">${conn.tank_number}</span>
                            </div>
                            <div class="info-row ${lowTank ? 'warning' : ''}">
                                <span class="label">Tank Volume:</span>
                                <span class="value">${conn.tank_volume.toFixed(2)}L ${lowTank ? '⚠️' : ''}</span>
                            </div>
                            <div class="info-row">
                                <span class="label">Tank Capacity:</span>
                                <span class="value">${conn.tank_capacity.toFixed(2)}L</span>
                            </div>
                            <div class="info-row">
                                <span class="label">Warehouse:</span>
                                <span class="value">${conn.warehouse}</span>
                            </div>
                            <div class="info-row ${lowWarehouse ? 'warning' : ''}">
                                <span class="label">Warehouse Stock:</span>
                                <span class="value">${conn.warehouse_stock.toFixed(2)}L ${lowWarehouse ? '⚠️' : ''}</span>
                            </div>
                            ${conn.attendant ? `
                            <div class="info-row">
                                <span class="label">👷 Attendant:</span>
                                <span class="value">${conn.attendant}</span>
                            </div>
                            ` : ''}
                        </div>
                        
                        ${lowTank || lowWarehouse ? `
                        <div class="warning-box">
                            <strong>⚠️ Low Stock Warning</strong><br>
                            ${lowTank ? `Tank volume is below 500L<br>` : ''}
                            ${lowWarehouse ? `Warehouse stock is below 500L` : ''}
                        </div>
                        ` : ''}
                    </div>
                `
            }],
            primary_action_label: 'OK',
            primary_action: function() {
                d.hide();
            }
        });
        
        d.show();
    }

    search_products() {
        const term = $('#product-search').val().trim().toLowerCase();
        if (!term) {
            this.render_products(this.allProducts);
            return;
        }
        const filtered = this.allProducts.filter(p => 
            p.item_name.toLowerCase().includes(term) || 
            p.item_code.toLowerCase().includes(term)
        );
        this.render_products(filtered);
    }

    search_customer() {
        const term = $('#customer-search').val().trim();
        if (!term) {
            frappe.show_alert({message: 'Enter customer details', indicator: 'orange'});
            return;
        }

        frappe.call({
            method: 'apple.apple.page.apple_pos.apple_pos.lookup_customer',
            args: { search_term: term, company: this.company },
            callback: (r) => {
                if (r.message) {
                    if (Array.isArray(r.message)) {
                        this.show_customer_dialog(r.message);
                    } else {
                        this.set_customer(r.message);
                    }
                } else {
                    frappe.show_alert({message: 'Customer not found', indicator: 'red'});
                }
            }
        });
    }

    show_customer_dialog(customers) {
        const d = new frappe.ui.Dialog({
            title: 'Select Customer',
            fields: [{
                fieldtype: 'HTML',
                options: customers.map(c => `
                    <div class="customer-item" data-customer='${JSON.stringify(c)}' style="padding:8px; border:1px solid #ddd; margin:5px; cursor:pointer; border-radius:5px;">
                        <strong>${c.customer_name}</strong><br>
                        <small>${c.mobile_no || ''}</small>
                    </div>
                `).join('')
            }]
        });
        d.show();
        d.$wrapper.find('.customer-item').on('click', function() {
            this.set_customer($(this).data('customer'));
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
            </div>
        `);
    }

    clear_customer() {
        this.customer = null;
        $('#customer-search').val('');
        $('#customer-display').html('<div class="walk-in-customer">Walk-In Customer</div>');
    }

    add_to_cart(itemCode, price, itemName, isFuel = false, vatExempt = false) {
        if (!this.station) {
            frappe.show_alert({message: 'Select station first', indicator: 'red'});
            return;
        }

        let pump = null;
        if (isFuel) {
            pump = $(`.pump-selector[data-item="${itemCode}"]`).val();
            if (!pump) {
                frappe.show_alert({message: 'Select pump first', indicator: 'orange'});
                return;
            }
            
            // Validate fuel sale before adding
            this.validate_and_add_fuel(itemCode, price, itemName, pump, vatExempt);
            return;
        }

        // Non-fuel items: add directly
        this.add_item_to_cart(itemCode, price, itemName, pump, isFuel, vatExempt);
    }

    validate_and_add_fuel(itemCode, price, itemName, pump, vatExempt) {
        // Show loading
        frappe.show_alert({message: '⏳ Validating...', indicator: 'blue'}, 2);
        
        frappe.call({
            method: 'apple.apple.page.apple_pos.apple_pos.validate_fuel_sale',
            args: {
                pump: pump,
                station: this.station,
                quantity: 1 // Initial validation for 1L
            },
            callback: (r) => {
                if (r.message && r.message.success) {
                    // Show warnings if any
                    if (r.message.warnings && r.message.warnings.length > 0) {
                        r.message.warnings.forEach(warning => {
                            frappe.show_alert({
                                message: `⚠️ ${warning}`,
                                indicator: 'orange'
                            }, 4);
                        });
                    }
                    
                    // Add to cart
                    this.add_item_to_cart(itemCode, price, itemName, pump, true, vatExempt);
                    
                    // Show connection source
                    const sourceMsg = r.message.connection_source === 'tank_connection'
                        ? '📊 Using Tank Connection'
                        : '🔗 Using Direct Linkage';
                    console.log(sourceMsg);
                } else {
                    // Show errors
                    let errorMsg = '<ul style="text-align: left; margin: 0; padding-left: 20px;">';
                    if (r.message.errors) {
                        r.message.errors.forEach(err => {
                            errorMsg += `<li>${err}</li>`;
                        });
                    }
                    errorMsg += '</ul>';
                    
                    frappe.msgprint({
                        title: '❌ Validation Failed',
                        message: errorMsg,
                        indicator: 'red'
                    });
                }
            }
        });
    }

    add_item_to_cart(itemCode, price, itemName, pump, isFuel, vatExempt) {
        const existingIndex = this.cart.findIndex(i => i.item_code === itemCode && i.pump === pump);
        
        if (existingIndex > -1) {
            this.cart[existingIndex].qty += 1;
            this.cart[existingIndex].amount = this.cart[existingIndex].qty * this.cart[existingIndex].rate;
        } else {
            this.cart.push({
                item_code: itemCode,
                item_name: itemName,
                rate: parseFloat(price),
                qty: 1,
                amount: parseFloat(price),
                pump: pump,
                is_fuel: isFuel,
                vat_exempt: vatExempt
            });
        }

        this.update_cart_display();
        frappe.show_alert({message: `✅ ${itemName} added`, indicator: 'green'});
    }

    update_cart_display() {
        if (this.cart.length === 0) {
            $('#cart-items').html('<div class="empty-cart"><div class="empty-icon">🛒</div><p>Cart is empty</p></div>');
            $('#cart-count').text('0');
            this.calculate_totals();
            return;
        }

        let html = this.cart.map((item, idx) => `
            <div class="cart-item ${item.is_fuel ? 'fuel-item' : ''}">
                <div class="item-details">
                    <div class="item-name">${item.item_name}${item.vat_exempt ? ' *' : ''}</div>
                    ${item.pump ? `<div class="pump-info">${item.pump}</div>` : ''}
                    <div class="item-price">₦${this.format_currency(item.rate)} × ${item.qty}</div>
                </div>
                <div class="item-actions">
                    <div class="qty-control">
                        <button class="qty-btn minus" data-idx="${idx}">−</button>
                        <input type="number" class="qty-value" value="${item.qty}" data-idx="${idx}" min="0.01" step="0.01">
                        <button class="qty-btn plus" data-idx="${idx}">+</button>
                    </div>
                    <div class="item-total">₦${this.format_currency(item.amount)}</div>
                    <button class="remove-btn" data-idx="${idx}">🗑️</button>
                </div>
            </div>
        `).join('');

        $('#cart-items').html(html);
        $('#cart-count').text(this.cart.length);
        this.calculate_totals();
    }

    update_item_qty(idx, newQty) {
        if (newQty <= 0) {
            this.cart.splice(idx, 1);
        } else {
            // If fuel item, validate quantity change
            if (this.cart[idx].is_fuel && this.cart[idx].pump) {
                this.validate_fuel_quantity(idx, newQty);
                return;
            }
            
            this.cart[idx].qty = newQty;
            this.cart[idx].amount = newQty * this.cart[idx].rate;
        }
        this.update_cart_display();
    }

    validate_fuel_quantity(idx, newQty) {
        const item = this.cart[idx];
        
        frappe.call({
            method: 'apple.apple.page.apple_pos.apple_pos.validate_fuel_sale',
            args: {
                pump: item.pump,
                station: this.station,
                quantity: newQty
            },
            callback: (r) => {
                if (r.message && r.message.success) {
                    item.qty = newQty;
                    item.amount = newQty * item.rate;
                    this.update_cart_display();
                } else {
                    frappe.msgprint({
                        title: 'Quantity Validation Failed',
                        message: r.message.errors ? r.message.errors.join('<br>') : 'Invalid quantity',
                        indicator: 'red'
                    });
                }
            }
        });
    }

    clear_cart() {
        if (this.cart.length === 0) return;
        frappe.confirm('Clear cart?', () => {
            this.cart = [];
            this.update_cart_display();
        });
    }

    calculate_totals() {
        const subtotal = this.cart.reduce((sum, item) => sum + item.amount, 0);
        const discountPercent = parseFloat($('#discount-input').val()) || 0;
        const discountAmount = (subtotal * discountPercent) / 100;
        const afterDiscount = subtotal - discountAmount;
        
        let taxableAmount = 0;
        let taxExemptAmount = 0;
        
        this.cart.forEach(item => {
            const itemAfterDiscount = item.amount * ((100 - discountPercent) / 100);
            if (item.vat_exempt) {
                taxExemptAmount += itemAfterDiscount;
            } else {
                taxableAmount += itemAfterDiscount;
            }
        });
        
        const taxAmount = taxableAmount * (this.vatRate / 100);
        const grandTotal = afterDiscount + taxAmount;
        
        $('#subtotal').text(`₦${this.format_currency(subtotal)}`);
        $('#discount-amount').text(`(₦${this.format_currency(discountAmount)})`);
        
        if (taxExemptAmount > 0 && taxableAmount > 0) {
            $('#tax-amount').html(`
                <div style="font-size: 10px; color: #666;">
                    Taxable: ₦${this.format_currency(taxableAmount)}<br>
                    Exempt: ₦${this.format_currency(taxExemptAmount)}
                </div>
                <strong>₦${this.format_currency(taxAmount)}</strong>
            `);
        } else if (taxableAmount > 0) {
            $('#tax-amount').text(`₦${this.format_currency(taxAmount)}`);
        } else {
            $('#tax-amount').html('<span style="color: #999;">₦0.00</span>');
        }
        
        $('#grand-total').text(`₦${this.format_currency(grandTotal)}`);
        
        this.currentTotal = grandTotal;
        this.taxableAmount = taxableAmount;
        this.taxExemptAmount = taxExemptAmount;
        this.taxAmount = taxAmount;
        
        this.calculate_change();
    }

    calculate_change() {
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

    complete_sale() {
        if (!this.station) {
            frappe.show_alert({message: 'Select station', indicator: 'red'});
            return;
        }
        if (this.cart.length === 0) {
            frappe.show_alert({message: 'Cart is empty', indicator: 'red'});
            return;
        }
        if (this.selectedPaymentMode === 'Cash') {
            const received = parseFloat($('#amount-received').val()) || 0;
            if (received < this.currentTotal) {
                frappe.show_alert({message: 'Insufficient amount', indicator: 'red'});
                return;
            }
        }

        const saleData = {
            station: this.station,
            customer: this.customer?.name,
            items: this.cart,
            payment_mode: this.selectedPaymentMode,
            discount_percent: parseFloat($('#discount-input').val()) || 0,
            paid_amount: parseFloat($('#amount-received').val()) || this.currentTotal
        };
        
        frappe.call({
            method: 'apple.apple.page.apple_pos.apple_pos.create_sales_invoice',
            args: { sale_data: saleData },
            freeze: true,
            freeze_message: '⏳ Processing...',
            callback: (r) => {
                if (r.message && r.message.success) {
                    this.show_receipt_preview(r.message);
                } else {
                    frappe.msgprint({
                        title: 'Error',
                        message: r.message?.error || 'Failed to create invoice',
                        indicator: 'red'
                    });
                }
            }
        });
    }

    show_receipt_preview(saleResult) {
        this.lastInvoice = saleResult.invoice;
        const receiptHTML = this.generate_receipt_html(saleResult);
        
        const d = new frappe.ui.Dialog({
            title: '✅ Sale Completed',
            size: 'large',
            fields: [{
                fieldtype: 'HTML',
                options: `
                    <div style="text-align:center; padding:15px;">
                        <div style="font-size:40px; color:#28a745; margin-bottom:15px;">✅</div>
                        <h3>Sale Completed!</h3>
                        <p>Invoice: <strong>${saleResult.invoice}</strong></p>
                        <p>Grand Total: <strong>₦${this.format_currency(saleResult.total_amount)}</strong></p>
                        ${saleResult.change > 0 ? `<p>Change: <strong>₦${this.format_currency(saleResult.change)}</strong></p>` : ''}
                    </div>
                    <div style="border:2px solid #ddd; padding:15px; margin:15px 0; max-height:350px; overflow-y:auto;">
                        ${receiptHTML}
                    </div>
                `
            }],
            primary_action_label: '🖨️ Print Receipt',
            primary_action: () => {
                this.print_receipt(receiptHTML);
                d.hide();
                this.reset_pos();
            },
            secondary_action_label: 'Close',
            secondary_action: () => {
                d.hide();
                this.reset_pos();
            }
        });
        
        d.show();
        $('#print-last-btn').show();
    }

    generate_receipt_html(saleResult) {
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-NG');
        const timeStr = now.toLocaleTimeString('en-NG');
        
        const subtotal = this.cart.reduce((sum, item) => sum + item.amount, 0);
        const discountPercent = parseFloat($('#discount-input').val()) || 0;
        const discountAmount = (subtotal * discountPercent) / 100;
        
        const hasTaxable = this.cart.some(item => !item.vat_exempt);
        const hasExempt = this.cart.some(item => item.vat_exempt);
        const showBreakdown = hasTaxable && hasExempt;
        
        return `
            <div class="receipt-container" style="font-family: monospace; max-width: 380px; margin: 0 auto; padding: 15px; background: white;">
                <div style="text-align: center; margin-bottom: 15px;">
                    ${this.companyData?.company_logo ? `<img src="${this.companyData.company_logo}" style="max-width: 120px; margin-bottom: 8px;">` : ''}
                    <h2 style="margin: 5px 0; font-size: 18px;">${this.companyData?.company_name || this.company}</h2>
                    <p style="margin: 5px 0; font-size: 11px;">SALES RECEIPT</p>
                </div>
                
                <div style="border-top: 2px solid #000; border-bottom: 2px solid #000; padding: 8px 0; margin: 12px 0;">
                    <div style="display: flex; justify-content: space-between; font-size: 11px; margin: 2px 0;">
                        <span>Invoice:</span>
                        <span><strong>${saleResult.invoice}</strong></span>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 11px; margin: 2px 0;">
                        <span>Date:</span>
                        <span>${dateStr} ${timeStr}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 11px; margin: 2px 0;">
                        <span>Cashier:</span>
                        <span>${this.currentUser}</span>
                    </div>
                    ${this.customer ? `
                    <div style="display: flex; justify-content: space-between; font-size: 11px; margin: 2px 0;">
                        <span>Customer:</span>
                        <span>${this.customer.customer_name}</span>
                    </div>
                    ` : ''}
                </div>
                
                <div style="margin: 12px 0;">
                    <table style="width: 100%; font-size: 11px; border-collapse: collapse;">
                        <thead>
                            <tr style="border-bottom: 1px solid #000;">
                                <th style="text-align: left; padding: 4px;">Item</th>
                                <th style="text-align: center; padding: 4px;">Qty</th>
                                <th style="text-align: right; padding: 4px;">Price</th>
                                <th style="text-align: right; padding: 4px;">Amt</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${this.cart.map(item => `
                                <tr>
                                    <td style="padding: 4px;">${item.item_name}${item.pump ? ` (${item.pump})` : ''}${item.vat_exempt ? ' *' : ''}</td>
                                    <td style="text-align: center; padding: 4px;">${item.qty}</td>
                                    <td style="text-align: right; padding: 4px;">₦${this.format_currency(item.rate)}</td>
                                    <td style="text-align: right; padding: 4px;">₦${this.format_currency(item.amount)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                    ${hasExempt ? '<div style="font-size: 9px; color: #666; margin-top: 4px;">* VAT Exempt</div>' : ''}
                </div>
                
                <div style="border-top: 2px solid #000; padding: 8px 0; margin: 12px 0;">
                    <div style="display: flex; justify-content: space-between; font-size: 12px; margin: 2px 0; font-weight: bold;">
                        <span>Total of Goods Sold:</span>
                        <span>₦${this.format_currency(subtotal)}</span>
                    </div>
                    ${discountPercent > 0 ? `
                    <div style="display: flex; justify-content: space-between; font-size: 11px; margin: 2px 0;">
                        <span>Discount (${discountPercent}%):</span>
                        <span>-₦${this.format_currency(discountAmount)}</span>
                    </div>
                    ` : ''}
                    
                    ${showBreakdown ? `
                    <div style="border-top: 1px dashed #666; margin: 6px 0; padding-top: 4px;">
                        <div style="display: flex; justify-content: space-between; font-size: 10px; margin: 2px 0; color: #666;">
                            <span>Taxable Amount:</span>
                            <span>₦${this.format_currency(saleResult.taxable_amount || this.taxableAmount)}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; font-size: 10px; margin: 2px 0; color: #666;">
                            <span>VAT Exempt Amount:</span>
                            <span>₦${this.format_currency(saleResult.tax_exempt_amount || this.taxExemptAmount)}</span>
                        </div>
                    </div>
                    ` : ''}
                    
                    ${hasTaxable ? `
                    <div style="display: flex; justify-content: space-between; font-size: 11px; margin: 2px 0;">
                        <span>VAT (${saleResult.vat_rate || this.vatRate}%):</span>
                        <span>₦${this.format_currency(saleResult.vat_amount || this.taxAmount)}</span>
                    </div>
                    ` : ''}
                    
                    <div style="display: flex; justify-content: space-between; font-size: 15px; font-weight: bold; margin: 8px 0; border-top: 2px solid #000; padding-top: 8px;">
                        <span>GRAND TOTAL:</span>
                        <span>₦${this.format_currency(saleResult.total_amount)}</span>
                    </div>
                </div>
                
                <div style="border-top: 1px solid #000; padding: 8px 0; margin: 12px 0;">
                    <div style="display: flex; justify-content: space-between; font-size: 11px; margin: 2px 0;">
                        <span>Payment:</span>
                        <span><strong>${this.selectedPaymentMode}</strong></span>
                    </div>
                    ${this.selectedPaymentMode === 'Cash' ? `
                    <div style="display: flex; justify-content: space-between; font-size: 11px; margin: 2px 0;">
                        <span>Amount Received:</span>
                        <span>₦${this.format_currency(saleResult.paid_amount)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 13px; font-weight: bold; margin: 2px 0;">
                        <span>Change:</span>
                        <span>₦${this.format_currency(saleResult.change)}</span>
                    </div>
                    ` : ''}
                </div>
                
                <div style="text-align: center; margin-top: 20px; padding-top: 12px; border-top: 2px dashed #000; font-size: 10px;">
                    <p style="margin: 4px 0;">Thank you for your business!</p>
                    ${hasExempt ? '<p style="margin: 8px 0; font-size: 9px; color: #666;">* Items marked are VAT exempt</p>' : ''}
                    <p style="margin: 12px 0 4px 0; font-size: 9px;">Powered by Apple POS</p>
                </div>
            </div>
        `;
    }

    print_receipt(html) {
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Receipt - ${this.lastInvoice}</title>
                <style>
                    @media print {
                        @page { margin: 0; }
                        body { margin: 1cm; }
                    }
                    body { font-family: monospace; }
                </style>
            </head>
            <body onload="window.print(); window.close();">
                ${html}
            </body>
            </html>
        `);
        printWindow.document.close();
    }

    reprint_last() {
        if (!this.lastInvoice) {
            frappe.show_alert({message: 'No recent invoice', indicator: 'orange'});
            return;
        }
        window.open(`/api/method/frappe.utils.print_format.download_pdf?doctype=Sales Invoice&name=${this.lastInvoice}&format=Standard`, '_blank');
    }

    hold_sale() {
        if (this.cart.length === 0) {
            frappe.show_alert({message: 'Cart is empty', indicator: 'orange'});
            return;
        }

        const holdData = {
            cart: this.cart,
            customer: this.customer,
            discount: $('#discount-input').val(),
            timestamp: new Date().toISOString(),
            station: this.station
        };

        let holdSales = JSON.parse(localStorage.getItem('apple_held_sales') || '[]');
        holdSales.push(holdData);
        localStorage.setItem('apple_held_sales', JSON.stringify(holdSales));

        this.reset_pos();
        frappe.show_alert({message: `Held (${holdSales.length} total)`, indicator: 'green'});
    }

    recall_sale() {
        let holdSales = JSON.parse(localStorage.getItem('apple_held_sales') || '[]');
        if (holdSales.length === 0) {
            frappe.show_alert({message: 'No held sales', indicator: 'orange'});
            return;
        }

        const d = new frappe.ui.Dialog({
            title: '📋 Recall Sale',
            fields: [{
                fieldtype: 'HTML',
                options: `
                    <div style="max-height: 350px; overflow-y: auto;">
                        ${holdSales.map((sale, idx) => `
                            <div class="held-sale-item" data-idx="${idx}" style="padding: 12px; border: 2px solid #ddd; margin: 8px 0; cursor: pointer; border-radius: 6px;">
                                <div style="display: flex; justify-content: space-between;">
                                    <div>
                                        <strong>🛒 ${sale.cart.length} items</strong>
                                        <div style="font-size: 11px; color: #666; margin-top: 3px;">${new Date(sale.timestamp).toLocaleString()}</div>
                                    </div>
                                    <div style="font-size: 16px; font-weight: bold; color: #28a745;">
                                        ₦${this.format_currency(sale.cart.reduce((sum, item) => sum + item.amount, 0))}
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `
            }]
        });
        d.show();
        d.$wrapper.find('.held-sale-item').on('click', function() {
            const idx = $(this).data('idx');
            const sale = holdSales[idx];
            this.cart = sale.cart;
            this.customer = sale.customer;
            $('#discount-input').val(sale.discount || 0);
            if (this.customer) this.set_customer(this.customer);
            this.update_cart_display();
            holdSales.splice(idx, 1);
            localStorage.setItem('apple_held_sales', JSON.stringify(holdSales));
            d.hide();
            frappe.show_alert({message: 'Sale recalled', indicator: 'green'});
        }.bind(this));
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
        $('#station-select').on('change', function() { me.on_station_change($(this).val()); });
        let searchTimeout;
        $('#product-search').on('input', function() {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => me.search_products(), 300);
        });
        $(document).on('click', '.product-card', function() {
            me.add_to_cart($(this).data('item'), $(this).data('price'), $(this).data('name'), 
                $(this).data('is-fuel') === true || $(this).data('is-fuel') === 'true',
                $(this).data('vat-exempt') === true || $(this).data('vat-exempt') === 'true');
        });
        $('#search-customer-btn').on('click', () => me.search_customer());
        $('#customer-search').on('keypress', function(e) { if (e.which === 13) me.search_customer(); });
        $(document).on('click', '.qty-btn.minus', function() { me.update_item_qty($(this).data('idx'), me.cart[$(this).data('idx')].qty - 1); });
        $(document).on('click', '.qty-btn.plus', function() { me.update_item_qty($(this).data('idx'), me.cart[$(this).data('idx')].qty + 1); });
        $(document).on('input', '.qty-value', function() { me.update_item_qty($(this).data('idx'), parseFloat($(this).val()) || 0); });
        $(document).on('click', '.remove-btn', function() { me.cart.splice($(this).data('idx'), 1); me.update_cart_display(); });
        $('#clear-cart-btn').on('click', () => me.clear_cart());
        $('#discount-input').on('input', () => me.calculate_totals());
        $('#amount-received').on('input', () => me.calculate_change());
        $(document).on('click', '.quick-amt', function() {
            $('#amount-received').val($(this).data('amount'));
            me.calculate_change();
        });
        $(document).on('click', '.payment-btn', function() {
            $('.payment-btn').removeClass('active');
            $(this).addClass('active');
            me.selectedPaymentMode = $(this).data('mode');
        });
        $('#hold-btn').on('click', () => me.hold_sale());
        $('#recall-btn').on('click', () => me.recall_sale());
        $('#cancel-btn').on('click', () => me.reset_pos());
        $('#complete-sale-btn').on('click', () => me.complete_sale());
        $('#print-last-btn').on('click', () => me.reprint_last());
        $('#diagnostic-btn').on('click', () => me.run_diagnostics());
    }

    restore_session() {
        const station = localStorage.getItem('apple_pos_station');
        if (station) $('#station-select').val(station).trigger('change');
    }

    format_currency(amount) {
        return parseFloat(amount || 0).toLocaleString('en-NG', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    apply_styling() {
        if ($('#apple-pos-styles').length) return;
        $('head').append(`
            <style id="apple-pos-styles">
                * { box-sizing: border-box; }
                .apple-pos-system {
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
                .station-select {
                    padding: 6px 12px;
                    border: 2px solid #ddd;
                    border-radius: 6px;
                    font-size: 13px;
                    min-width: 220px;
                }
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
                .search-bar { margin-bottom: 0; }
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
                .products-grid {
                    flex: 1;
                    overflow-y: auto;
                    display: grid;
                    grid-template-columns: repeat(auto-fill, minmax(115px, 1fr));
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
                .product-card.fuel {
                    background: linear-gradient(135deg, #fff3cd 0%, #ffeaa7 100%);
                    border-color: #ffc107;
                }
                .product-card.vat-exempt {
                    background: linear-gradient(135deg, #d1ecf1 0%, #bee5eb 100%);
                    border-color: #17a2b8;
                }
                .product-icon { font-size: 28px; margin-bottom: 6px; }
                .product-name { font-weight: 600; font-size: 11px; margin: 4px 0; color: #333; }
                .product-price { font-size: 12px; font-weight: 700; color: #28a745; }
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
                .pump-selector {
                    width: 100%;
                    padding: 4px;
                    margin-top: 6px;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    font-size: 10px;
                }
                
                /* Connection info dialog styles */
                .connection-info {
                    padding: 10px;
                }
                .conn-badge {
                    display: inline-block;
                    padding: 6px 12px;
                    border-radius: 12px;
                    font-size: 11px;
                    font-weight: 700;
                    letter-spacing: 0.5px;
                }
                .conn-badge.tank-conn {
                    background: #10b981;
                    color: white;
                }
                .conn-badge.direct-conn {
                    background: #f59e0b;
                    color: white;
                }
                .info-grid {
                    margin-top: 15px;
                }
                .info-row {
                    display: flex;
                    justify-content: space-between;
                    padding: 8px;
                    border-bottom: 1px solid #e9ecef;
                }
                .info-row.warning {
                    background: #fff3cd;
                    border-color: #ffc107;
                }
                .info-row .label {
                    font-weight: 600;
                    color: #64748b;
                }
                .info-row .value {
                    font-weight: 700;
                    color: #1e293b;
                }
                .warning-box {
                    margin-top: 15px;
                    padding: 12px;
                    background: #fff3cd;
                    border: 2px solid #ffc107;
                    border-radius: 8px;
                    font-size: 12px;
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
                .customer-display { min-height: 35px; }
                .walk-in-customer, .selected-customer {
                    padding: 8px;
                    background: #e7f3ff;
                    border: 1px solid #b3d7ff;
                    border-radius: 5px;
                    font-size: 12px;
                }
                .selected-customer strong { color: #007bff; }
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
                .cart-item.fuel-item {
                    background: #fff3cd;
                    border-color: #ffc107;
                }
                .item-details { flex: 1; }
                .item-name { font-weight: 600; font-size: 12px; color: #333; }
                .pump-info { font-size: 10px; color: #666; margin-top: 1px; }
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
                .total-row.grand-total {
                    border-top: 2px solid #28a745;
                    margin-top: 6px;
                    padding-top: 8px;
                    font-size: 16px;
                    font-weight: 700;
                    color: #28a745;
                }
                .discount-field {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                }
                .discount-field input {
                    width: 45px;
                    padding: 2px 4px;
                    border: 1px solid #ddd;
                    border-radius: 3px;
                    text-align: center;
                    font-size: 11px;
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
                    grid-template-columns: repeat(6, 1fr);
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
                    grid-template-columns: repeat(3, 1fr);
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
                .btn-lg { padding: 12px 20px; font-size: 12px; grid-column: span 3; }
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
                ::-webkit-scrollbar { width: 5px; }
                ::-webkit-scrollbar-track { background: #f1f1f1; }
                ::-webkit-scrollbar-thumb { background: #888; border-radius: 3px; }
                ::-webkit-scrollbar-thumb:hover { background: #555; }
            </style>
        `);
    }
}

console.log('🍎 Apple POS - Tank Connection Enhanced & Ready!');